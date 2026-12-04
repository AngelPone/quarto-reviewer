// Stateless GitHub App worker for quarto-opr:
// - Public cached review index (GET /reviews) and repo category lookup (GET /categories)
// - Anonymous peer review submission & lookup (POST /reviews/anonymous, GET /reviews/anonymous/mine)
//   using Ed25519-signed `anon_pass` tokens from the trusted sign-in service (default)
//   and the GitHub App installation token so Discussions are authored by the App bot
//   with a one-way, non-decryptable pseudonymous reviewer ID.
// - Optional sign-in-side `anon_pass` issuer (POST /anon/pass) and legacy /auth/* routes.

export interface Env {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  STATE_KEY: string;
  ALLOWED_ORIGINS?: string;
  GITHUB_APP_ID: string;
  GITHUB_APP_PRIVATE_KEY: string; // PKCS#8 PEM; `\n` escapes allowed
  GITHUB_APP_BOT_ID?: string; // Optional pinned immutable GraphQL Bot node ID

  // Service-side anonymous review configuration:
  ANON_KEY?: string; // Secret HMAC key for per-paper non-decryptable anonId
  ANON_ISSUER?: string; // Expected `iss` claim in anon_pass (default: "quarto-opr-signin")
  ANON_ISSUER_PUBLIC_KEY?: string; // Ed25519 SPKI PEM or JSON map { kid: pem } from trusted signin

  // Sign-in-side anonymous pass issuer configuration (only on trusted signin deployment):
  SIGNIN_ANON_KEY?: string; // Secret HMAC key for per-repo subject pseudonym
  ANON_ISSUER_PRIVATE_KEY?: string; // Ed25519 PKCS#8 PEM for signing anon_pass JWTs
  ANON_ISSUER_KID?: string; // Key ID for signing key rotation (default: "v1")
}

const UA = 'quarto-opr-worker';
const API = 'https://api.github.com';
const REPO_RE = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;
const FILE_RE = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[^\\\0\s][^\\\0]*$/;
const CAT_RE = /^[^\0\n]{1,100}$/;
const BLOCK_ID_RE = /^[A-Za-z0-9_.:-]{1,128}$/;
const STATE_TTL = 600_000;
const ORIGINS_TTL = 300;
const ANON_PASS_TTL = 8 * 3600;
const MAX_ANON_REQUEST_BYTES = 65_536;
const MAX_DISCUSSION_BODY_CHARS = 65_536;
const MIN_REVIEW_CHARS = 100;
const MAX_COMMENTS = 100;
const MAX_DISCUSSION_PAGES = 10;
const DEFAULT_ANON_ISSUER = 'quarto-opr-signin';
const ANON_AUDIENCE = 'quarto-opr-service';
const ANON_SCOPE = 'opr:anonymous';

const RECS = ['accept', 'minor', 'major', 'reject'] as const;
type Recommendation = (typeof RECS)[number];
const REC_BODY: Record<Recommendation, string> = {
  accept: 'Accept',
  minor: 'Minor revision',
  major: 'Major revision',
  reject: 'Reject',
};

const META_RE = /^\s*<!--\s*quarto-(?:opr|reviewer)\s+(\{[\s\S]*?\})\s*-->/;
const OPR_MARKER_GLOBAL_RE = /<!--\s*quarto-(?:opr|reviewer)(?::[\w-]+)?(?:\s[\s\S]*?)?-->/gi;

const enc = new TextEncoder();
const dec = new TextDecoder();
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const page = (title: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 16px}</style></head><body><h1>${esc(title)}</h1>${body}</body></html>`;

const html = (status: number, title: string, body: string) =>
  new Response(page(title, body), { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });
const redirect = (to: string) => new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } });

// ---- encoding & crypto helpers -------------------------------------------------

const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const u = typeof b === 'string' ? enc.encode(b) : new Uint8Array(b);
  let s = '';
  for (const c of u) s += String.fromCharCode(c);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const unb64url = (s: string) => {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

const pemToDer = (pem: string) => {
  const cleaned = pem.replace(/\\n/g, '\n').replace(/-----[^-]+-----|\s/g, '');
  return Uint8Array.from(atob(cleaned), (c) => c.charCodeAt(0));
};

const hmac = async (key: string, data: string) =>
  new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(data)));

const hmacHex = async (key: string, data: string) => toHex(await hmac(key, data));

function equal(a: Uint8Array, b: Uint8Array): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return d === 0;
}

// ---- state: base64url(JSON) "." base64url(HMAC-SHA256) -------------------------

interface State {
  ret: string;
  repo: string;
  exp: number;
}

const seal = async (key: string, s: State) => {
  const body = b64url(JSON.stringify(s));
  return `${body}.${b64url(await hmac(key, body))}`;
};

async function open(key: string, token: string): Promise<State | undefined> {
  const [body, sig, extra] = token.split('.');
  if (!body || !sig || extra !== undefined) return undefined;
  try {
    if (!equal(await hmac(key, body), unb64url(sig))) return undefined;
    const s = JSON.parse(dec.decode(unb64url(body)));
    if (typeof s?.ret !== 'string' || typeof s?.repo !== 'string' || typeof s?.exp !== 'number' || s.exp < Date.now()) return undefined;
    return s;
  } catch {
    return undefined;
  }
}

// ---- anonymous pass (Ed25519 JWT) & non-decryptable pseudonyms -----------------

export interface AnonPassIssueParams {
  repo: string;
  repoId: number;
  userId: number;
  ttlSeconds?: number;
}

/**
 * Sign-in side: derives a non-decryptable per-repo subject pseudonym from the numeric
 * GitHub user ID and signs a short-lived Ed25519 `anon_pass` JWT.
 * No GitHub token, user ID, or login is included in the returned pass.
 */
export async function issueAnonPass(env: Env, params: AnonPassIssueParams): Promise<{ anon_pass: string; expires: number }> {
  if (!env.SIGNIN_ANON_KEY || !env.ANON_ISSUER_PRIVATE_KEY) {
    throw new Error('anonymous pass issuer not configured');
  }
  const repo = params.repo.toLowerCase();
  if (!REPO_RE.test(repo) || !Number.isInteger(params.repoId) || params.repoId <= 0 || !Number.isInteger(params.userId) || params.userId <= 0) {
    throw new Error('invalid anonymous pass parameters');
  }
  const now = Math.floor(Date.now() / 1000);
  const ttl = Math.max(60, Math.min(ANON_PASS_TTL, Math.floor(params.ttlSeconds ?? ANON_PASS_TTL)));
  const sub = await hmacHex(env.SIGNIN_ANON_KEY, JSON.stringify(['quarto-opr:signin:v1', params.repoId, params.userId]));
  const header = b64url(JSON.stringify({ alg: 'EdDSA', typ: 'JWT', kid: env.ANON_ISSUER_KID || 'v1' }));
  const payload = b64url(JSON.stringify({
    iss: env.ANON_ISSUER || DEFAULT_ANON_ISSUER,
    aud: ANON_AUDIENCE,
    scope: ANON_SCOPE,
    sub,
    repo,
    repoId: params.repoId,
    iat: now,
    exp: now + ttl,
  }));
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(env.ANON_ISSUER_PRIVATE_KEY), { name: 'Ed25519' }, false, ['sign']);
  const sig = await crypto.subtle.sign('Ed25519', key, enc.encode(`${header}.${payload}`));
  return { anon_pass: `${header}.${payload}.${b64url(sig)}`, expires: (now + ttl) * 1000 };
}

function resolveIssuerPublicKeyPem(raw: string, kid: unknown): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('{')) {
    try {
      const map = JSON.parse(trimmed);
      if (!map || typeof map !== 'object' || typeof kid !== 'string' || !kid) return undefined;
      const pem = map[kid];
      return typeof pem === 'string' && pem.trim() ? pem : undefined;
    } catch {
      return undefined;
    }
  }
  return trimmed;
}

/**
 * Service side: verifies an Ed25519-signed `anon_pass` JWT issued by the trusted sign-in service.
 * Strictly pins alg=EdDSA, issuer, audience, scope, repository name & numeric repoId, and expiry.
 */
export async function verifyAnonPass(env: Env, token: string, expectedRepo: string, expectedRepoId: number): Promise<{ sub: string } | undefined> {
  if (!env.ANON_ISSUER_PUBLIC_KEY) return undefined;
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return undefined;
  try {
    const header: any = JSON.parse(dec.decode(unb64url(parts[0])));
    if (header?.alg !== 'EdDSA' || header?.typ !== 'JWT') return undefined;
    const pem = resolveIssuerPublicKeyPem(env.ANON_ISSUER_PUBLIC_KEY, header.kid);
    if (!pem) return undefined;
    const key = await crypto.subtle.importKey('spki', pemToDer(pem), { name: 'Ed25519' }, false, ['verify']);
    const ok = await crypto.subtle.verify('Ed25519', key, unb64url(parts[2]), enc.encode(`${parts[0]}.${parts[1]}`));
    if (!ok) return undefined;
    const claims: any = JSON.parse(dec.decode(unb64url(parts[1])));
    const now = Math.floor(Date.now() / 1000);
    const expectedIss = env.ANON_ISSUER || DEFAULT_ANON_ISSUER;
    if (
      claims?.iss !== expectedIss ||
      claims?.aud !== ANON_AUDIENCE ||
      claims?.scope !== ANON_SCOPE ||
      typeof claims?.sub !== 'string' ||
      !/^[a-f0-9]{64}$/.test(claims.sub) ||
      typeof claims?.repo !== 'string' ||
      claims.repo.toLowerCase() !== expectedRepo.toLowerCase() ||
      !Number.isInteger(claims?.repoId) ||
      claims.repoId !== expectedRepoId ||
      typeof claims?.exp !== 'number' ||
      claims.exp <= now ||
      typeof claims?.iat !== 'number' ||
      claims.iat > now + 60
    ) {
      return undefined;
    }
    return { sub: claims.sub };
  } catch {
    return undefined;
  }
}

/**
 * Service-layer non-decryptable per-paper anonymous ID.
 * Uses an unambiguous JSON array encoding with immutable numeric repoId and case-sensitive file path.
 */
async function deriveAnonId(env: Env, repoId: number, file: string, subject: string): Promise<string> {
  if (!env.ANON_KEY) throw new HttpError(503, 'anonymous_disabled', 'Anonymous reviews are not configured on this service');
  return hmacHex(env.ANON_KEY, JSON.stringify(['quarto-opr:anon:v1', repoId, file, subject]));
}

// ---- allowed origins & repo policy ---------------------------------------------

const origin = (s: string): string | undefined => {
  try {
    const o = new URL(s).origin;
    return o === 'null' ? undefined : o;
  } catch {
    return undefined;
  }
};
const isLocal = (o: string) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);

/** The `origins:` list (block or inline) of a tiny YAML file (legacy `.github/quarto-opr.yml`). */
export function parseOrigins(yml: string): string[] {
  const out: string[] = [];
  let inList = false;
  const clean = (v: string) => v.replace(/\s+#.*$/, '').trim().replace(/^(['"])(.*)\1$/, '$2');
  for (const raw of yml.split(/\r?\n/)) {
    const m = /^origins:\s*(.*)$/.exec(raw);
    if (m) {
      const rest = clean(m[1]);
      inList = rest === '';
      const inline = /^\[(.*)\]$/.exec(rest);
      if (inline) for (const v of inline[1].split(',')) out.push(clean(v));
      continue;
    }
    if (!inList) continue;
    const item = /^\s*-\s*(.*)$/.exec(raw);
    if (item) out.push(clean(item[1]));
    else if (raw.trim() !== '' && !raw.trim().startsWith('#')) inList = false;
  }
  return out.map(origin).filter((o): o is string => !!o);
}

interface RepoConfig {
  origins: string[];
  anonymous: boolean;
}

async function repoConfig(repo: string): Promise<RepoConfig> {
  const cacheKey = `https://repoconfig.invalid/${encodeURIComponent(repo.toLowerCase())}`;
  const cache: Cache | undefined = typeof caches !== 'undefined' ? (caches as any).default : undefined;
  const hit = await cache?.match(cacheKey).catch(() => undefined);
  if (hit) return hit.json();

  const jsonUrl = `https://raw.githubusercontent.com/${repo}/HEAD/.github/peer-review.json`;
  let cfg: RepoConfig | undefined;
  let cacheable = false;
  try {
    const r = await fetch(jsonUrl, { headers: { 'User-Agent': UA } });
    if (r.ok) {
      try {
        const j: any = await r.json();
        if (j && typeof j === 'object' && Array.isArray(j.origins)) {
          const list = j.origins.filter((x: unknown): x is string => typeof x === 'string').map(origin).filter((o: string | undefined): o is string => !!o);
          cfg = { origins: list, anonymous: j.anonymous !== false };
          cacheable = true;
        } else {
          // Malformed peer-review.json: fail closed and do not fall back to legacy YAML.
          return { origins: [], anonymous: false };
        }
      } catch {
        return { origins: [], anonymous: false };
      }
    } else if (r.status === 404) {
      // Fall back to legacy `.github/quarto-opr.yml` only when peer-review.json is genuinely absent.
      const ymlUrl = `https://raw.githubusercontent.com/${repo}/HEAD/.github/quarto-opr.yml`;
      const yr = await fetch(ymlUrl, { headers: { 'User-Agent': UA } });
      if (yr.ok) {
        cfg = { origins: parseOrigins(await yr.text()), anonymous: true };
        cacheable = true;
      } else if (yr.status === 404) {
        cfg = { origins: [], anonymous: true };
        cacheable = true;
      } else {
        return { origins: [], anonymous: false };
      }
    } else {
      return { origins: [], anonymous: false };
    }
  } catch {
    return { origins: [], anonymous: false };
  }

  if (cfg && cacheable) {
    await cache?.put(cacheKey, new Response(JSON.stringify(cfg), { headers: { 'Cache-Control': `public, max-age=${ORIGINS_TTL}` } })).catch(() => {});
  }
  return cfg ?? { origins: [], anonymous: false };
}

async function allowed(env: Env, repo: string, o: string, cfg?: RepoConfig): Promise<boolean> {
  if (!o || o === 'null') return false;
  if (isLocal(o)) return true;
  if ((env.ALLOWED_ORIGINS ?? '').split(',').some((s) => origin(s.trim()) === o)) return true;
  const c = cfg ?? (await repoConfig(repo));
  return c.origins.includes(o);
}

const cors = (o: string) => ({
  'Access-Control-Allow-Origin': o,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '600',
  Vary: 'Origin',
});

// ---- GitHub OAuth & legacy /auth/* routes --------------------------------------

async function tokenRequest(env: Env, params: Record<string, string>) {
  const r = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': UA },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, ...params }),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) return undefined;
  return {
    access_token: String(j.access_token),
    refresh_token: j.refresh_token ? String(j.refresh_token) : '',
    expires: j.expires_in ? Date.now() + Number(j.expires_in) * 1000 : 0,
  };
}

async function login(url: URL, env: Env): Promise<Response> {
  const repo = url.searchParams.get('repo') ?? '';
  if (!REPO_RE.test(repo)) return html(400, 'Cannot sign in', '<p>Missing or invalid <code>repo</code> (expected <code>owner/name</code>).</p>');
  let back: URL;
  try {
    back = new URL(url.searchParams.get('return') ?? '');
  } catch {
    return html(400, 'Cannot sign in', '<p>Missing or invalid return address.</p>');
  }
  if (!/^https?:$/.test(back.protocol) || !(await allowed(env, repo, back.origin))) {
    return html(403, 'Cannot sign in', `<p><code>${esc(back.origin)}</code> is not an allowed origin for <code>${esc(repo)}</code>. Add it to <code>origins</code> in <code>.github/peer-review.json</code> in that repository.</p>`);
  }
  back.hash = '';
  const state = await seal(env.STATE_KEY, { ret: back.toString(), repo, exp: Date.now() + STATE_TTL });
  const u = new URL('https://github.com/login/oauth/authorize');
  u.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  u.searchParams.set('redirect_uri', `${url.origin}/auth/callback`);
  u.searchParams.set('state', state);
  u.searchParams.set('allow_signup', 'true');
  return redirect(u.toString());
}

async function callback(url: URL, env: Env): Promise<Response> {
  const st = await open(env.STATE_KEY, url.searchParams.get('state') ?? '');
  if (!st) return html(400, 'Sign-in expired', '<p>Go back to the page and choose “Sign in with GitHub” again.</p>');
  const back = new URL(st.ret);
  const fail = (code: string) => {
    back.hash = `rv-error=${code}`;
    return redirect(back.toString());
  };
  if (url.searchParams.get('error')) return fail(url.searchParams.get('error') === 'access_denied' ? 'denied' : 'failed');
  const code = url.searchParams.get('code');
  if (!code) return fail('failed');
  try {
    const t = await tokenRequest(env, { code, redirect_uri: `${url.origin}/auth/callback` });
    if (!t) return fail('exchange');
    const r = await fetch(`${API}/user`, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${t.access_token}`, 'User-Agent': UA, 'X-GitHub-Api-Version': '2022-11-28' },
    });
    const u: any = r.ok ? await r.json().catch(() => ({})) : {};
    if (!u.login) return fail('user');
    back.hash = new URLSearchParams({ 'rv-token': t.access_token, 'rv-refresh': t.refresh_token, 'rv-expires': String(t.expires), 'rv-login': u.login }).toString();
    return redirect(back.toString());
  } catch {
    return fail('failed');
  }
}

async function refresh(req: Request, env: Env): Promise<Response> {
  const o = req.headers.get('Origin') ?? '';
  let body: any;
  try {
    body = await req.json();
  } catch {
    body = undefined;
  }
  const repo = String(body?.repo ?? '');
  if (!o || !REPO_RE.test(repo) || !(await allowed(env, repo, o))) return json(403, { error: 'origin not allowed' });
  const h = cors(o);
  const rt = body?.refresh_token;
  if (typeof rt !== 'string' || !rt) return json(400, { error: 'refresh_token required' }, h);
  try {
    const t = await tokenRequest(env, { grant_type: 'refresh_token', refresh_token: rt });
    if (!t) return json(401, { error: 'refresh failed' }, h);
    return json(200, t, h);
  } catch {
    return json(502, { error: 'GitHub unreachable' }, h);
  }
}

// ---- GitHub App auth, GraphQL & bot identity -----------------------------------

const tokens = new Map<string, { token: string; expires: number }>();
const appSlugs = new Map<string, string>();

/** A 9-minute App JWT (RS256), backdated a minute for clock drift. */
async function appJwt(env: Env): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(env.GITHUB_APP_PRIVATE_KEY), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: String(env.GITHUB_APP_ID) }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(`${head}.${claims}`));
  return `${head}.${claims}.${b64url(sig)}`;
}

class GhError extends Error {
  status: number;
  constructor(status: number, msg: string) {
    super(msg);
    this.status = status;
  }
}

class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, msg: string) {
    super(msg);
    this.status = status;
    this.code = code;
  }
}

async function gh(token: string, method: string, path: string, body?: unknown): Promise<any> {
  const r = await fetch(API + path, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': UA,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new GhError(r.status, `${method} ${path}: ${r.status}`);
  return j;
}

async function gql(token: string, query: string, variables: Record<string, unknown>): Promise<any> {
  const j = await gh(token, 'POST', '/graphql', { query, variables });
  if (j.errors?.length) {
    const isNotFound = j.errors.some((e: any) => e.type === 'NOT_FOUND');
    const isForbidden = j.errors.some((e: any) => e.type === 'FORBIDDEN');
    throw new GhError(isNotFound ? 404 : isForbidden ? 403 : 502, String(j.errors[0].type || 'GRAPHQL_ERROR'));
  }
  return j.data;
}

/** Installation token scoped to a single repo and read/write discussions permission. */
async function installToken(env: Env, repo: string, mode: 'read' | 'write' = 'read'): Promise<string> {
  const key = `${mode}:${repo.toLowerCase()}`;
  const hit = tokens.get(key);
  if (hit && hit.expires - Date.now() > 300_000) return hit.token;
  const jwt = await appJwt(env);
  const inst = await gh(jwt, 'GET', `/repos/${repo}/installation`);
  const [, name] = repo.split('/');
  const t = await gh(jwt, 'POST', `/app/installations/${inst.id}/access_tokens`, {
    repositories: [name],
    permissions: { discussions: mode },
  });
  tokens.set(key, { token: t.token, expires: Date.parse(t.expires_at) });
  return t.token;
}

function clearRepoTokens(repo: string) {
  const k = repo.toLowerCase();
  tokens.delete(`read:${k}`);
  tokens.delete(`write:${k}`);
}

async function getAppSlug(env: Env): Promise<string | undefined> {
  const cached = appSlugs.get(env.GITHUB_APP_ID);
  if (cached) return cached;
  try {
    const jwt = await appJwt(env);
    const app = await gh(jwt, 'GET', '/app');
    const slug = typeof app?.slug === 'string' ? app.slug.trim().toLowerCase() : '';
    if (!slug) return undefined;
    appSlugs.set(env.GITHUB_APP_ID, slug);
    return slug;
  } catch {
    return undefined;
  }
}

function isVerifiedBotAuthor(author: any, appSlug: string | undefined, env: Env): boolean {
  if (!author || author.__typename !== 'Bot' || !appSlug) return false;
  if (env.GITHUB_APP_BOT_ID && author.id !== env.GITHUB_APP_BOT_ID) return false;
  const login = typeof author.login === 'string' ? author.login.replace(/\[bot\]$/i, '').toLowerCase() : '';
  return login === appSlug;
}

// ---- shared Discussion queries & metadata parsing ------------------------------

interface RepoCategoryInfo {
  repoNodeId: string;
  databaseId: number;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
}

const Q_REPO_CATS =
  'query($o:String!,$n:String!){repository(owner:$o,name:$n){id databaseId isPrivate visibility hasDiscussionsEnabled discussionCategories(first:50){nodes{id name slug}}}}';

const Q_DISCUSSIONS_PAGE =
  'query($o:String!,$n:String!,$c:ID!,$after:String){repository(owner:$o,name:$n){discussions(first:100,after:$after,categoryId:$c,orderBy:{field:UPDATED_AT,direction:DESC}){pageInfo{hasNextPage endCursor} nodes{id number url createdAt updatedAt closed locked body comments{totalCount} author{__typename login avatarUrl ... on Bot{id}}}}}}';

const M_CREATE_DISCUSSION =
  'mutation($input:CreateDiscussionInput!){createDiscussion(input:$input){discussion{id number url createdAt updatedAt body}}}';

const M_UPDATE_DISCUSSION =
  'mutation($input:UpdateDiscussionInput!){updateDiscussion(input:$input){discussion{id number url createdAt updatedAt body}}}';

const M_ADD_COMMENT =
  'mutation($input:AddDiscussionCommentInput!){addDiscussionComment(input:$input){comment{id}}}';

function parseMeta(body: unknown): any {
  if (typeof body !== 'string') return null;
  const m = META_RE.exec(body);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

async function resolveRepoCategory(token: string, repo: string, category: string, requireDiscussionsEnabled = false): Promise<RepoCategoryInfo> {
  const [owner, name] = repo.split('/');
  const data = await gql(token, Q_REPO_CATS, { o: owner, n: name });
  const r = data?.repository;
  if (!r || r.isPrivate || (r.visibility && r.visibility !== 'PUBLIC')) {
    throw new GhError(404, `${repo} is not a public repository`);
  }
  if (requireDiscussionsEnabled && r.hasDiscussionsEnabled === false) {
    throw new HttpError(400, 'discussions_disabled', `Discussions are turned off in ${repo}`);
  }
  const want = category.toLowerCase();
  const cat = r.discussionCategories?.nodes?.find((c: any) => c.name.toLowerCase() === want || c.slug.toLowerCase() === want);
  if (!cat) throw new GhError(404, `discussion category "${category}" not found in ${repo}`);
  return {
    repoNodeId: r.id,
    databaseId: Number(r.databaseId) || 0,
    categoryId: cat.id,
    categoryName: cat.name,
    categorySlug: cat.slug,
  };
}

async function fetchCategoryDiscussions(token: string, repo: string, categoryId: string): Promise<any[]> {
  const [owner, name] = repo.split('/');
  const all: any[] = [];
  let after: string | null = null;
  for (let i = 0; i < MAX_DISCUSSION_PAGES; i++) {
    const data = await gql(token, Q_DISCUSSIONS_PAGE, { o: owner, n: name, c: categoryId, after });
    const conn = data?.repository?.discussions;
    const nodes = conn?.nodes ?? [];
    for (const n of nodes) all.push(n);
    const next = conn?.pageInfo?.hasNextPage && conn?.pageInfo?.endCursor ? String(conn.pageInfo.endCursor) : null;
    if (!next) break;
    after = next;
  }
  return all;
}

// ---- public review index (GET /reviews) ----------------------------------------

function assignAnonTags(items: Array<{ anonymous: boolean; fullAnonId?: string; anonTag?: string; login: string }>) {
  const anons = items.filter((it) => it.anonymous && it.fullAnonId);
  if (!anons.length) return;
  for (const it of anons) {
    let len = 8;
    const id = it.fullAnonId!;
    while (len < id.length && anons.some((other) => other !== it && other.fullAnonId!.startsWith(id.slice(0, len)))) {
      len += 2;
    }
    it.anonTag = id.slice(0, len);
    it.login = `Anonymous (${it.anonTag})`;
  }
}

async function listReviews(env: Env, repo: string, category: string, file: string) {
  const token = await installToken(env, repo, 'read');
  const info = await resolveRepoCategory(token, repo, category);
  const nodes = await fetchCategoryDiscussions(token, repo, info.categoryId);

  let appSlugLoaded = false;
  let appSlug: string | undefined;
  const ensureAppSlug = async () => {
    if (!appSlugLoaded) {
      appSlugLoaded = true;
      appSlug = await getAppSlug(env);
    }
    return appSlug;
  };

  const seen = new Set<string>();
  const reviewers: any[] = [];
  for (const n of nodes) {
    const meta = parseMeta(n.body);
    if (!meta || meta.file !== file || !n.author?.login) continue;

    const claimsAnon = meta.anonymous === true && typeof meta.anonId === 'string' && /^[a-f0-9]{16,128}$/.test(meta.anonId);
    if (claimsAnon) {
      const slug = await ensureAppSlug();
      if (!isVerifiedBotAuthor(n.author, slug, env)) continue; // Ignore spoofed anonymous metadata from non-bot accounts
      const reviewerKey = `anon:${meta.anonId}`;
      if (seen.has(reviewerKey)) continue;
      seen.add(reviewerKey);
      const tag = meta.anonId.slice(0, 8);
      reviewers.push({
        login: `Anonymous (${tag})`,
        avatar: '',
        anonymous: true,
        anonTag: tag,
        reviewerKey,
        fullAnonId: meta.anonId,
        url: n.url,
        number: n.number,
        recommendation: meta.recommendation ?? null,
        coi: !!meta.coi,
        coiText: typeof meta.coiText === 'string' ? meta.coiText : '',
        version: meta.version ?? null,
        commit: meta.commit ?? null,
        created: n.createdAt ?? null,
        updated: n.updatedAt,
        replies: Number(n.comments?.totalCount) || 0,
        body: typeof n.body === 'string' ? n.body : '',
      });
    } else {
      const reviewerKey = `user:${String(n.author.login).toLowerCase()}`;
      if (seen.has(reviewerKey)) continue;
      seen.add(reviewerKey);
      reviewers.push({
        login: n.author.login,
        avatar: n.author.avatarUrl,
        anonymous: false,
        reviewerKey,
        url: n.url,
        number: n.number,
        recommendation: meta.recommendation ?? null,
        coi: !!meta.coi,
        coiText: typeof meta.coiText === 'string' ? meta.coiText : '',
        version: meta.version ?? null,
        commit: meta.commit ?? null,
        created: n.createdAt ?? null,
        updated: n.updatedAt,
        replies: Number(n.comments?.totalCount) || 0,
        body: typeof n.body === 'string' ? n.body : '',
      });
    }
  }

  assignAnonTags(reviewers);
  for (const r of reviewers) delete r.fullAnonId;

  return { count: reviewers.length, reviewers };
}

function reviewsCacheKey(repo: string, category: string, file: string) {
  return `https://reviews.invalid/${encodeURIComponent(repo.toLowerCase())}/${encodeURIComponent(category.toLowerCase())}/${encodeURIComponent(file)}`;
}

async function invalidateReviewsCache(repo: string, info: RepoCategoryInfo, requestedCategory: string, file: string) {
  const cache: Cache | undefined = typeof caches !== 'undefined' ? (caches as any).default : undefined;
  if (!cache) return;
  const keys = new Set([
    reviewsCacheKey(repo, requestedCategory, file),
    reviewsCacheKey(repo, info.categoryName, file),
    reviewsCacheKey(repo, info.categorySlug, file),
  ]);
  await Promise.all(Array.from(keys, (k) => cache.delete(k).catch(() => false)));
}

/** Public repository facts the configurator needs: numeric id and discussion categories. */
async function categories(url: URL, env: Env): Promise<Response> {
  const h = { 'Access-Control-Allow-Origin': '*' };
  const repo = url.searchParams.get('repo') ?? '';
  if (!REPO_RE.test(repo)) return json(400, { error: 'invalid repo' }, h);
  try {
    const token = await installToken(env, repo, 'read');
    const [owner, name] = repo.split('/');
    const j = await gh(token, 'POST', '/graphql', {
      query: 'query($o:String!,$n:String!){repository(owner:$o,name:$n){databaseId isPrivate visibility hasDiscussionsEnabled discussionCategories(first:50){nodes{name slug emoji description}}}}',
      variables: { o: owner, n: name },
    });
    const r = j.data?.repository;
    if (!r || r.isPrivate || (r.visibility && r.visibility !== 'PUBLIC')) throw new GhError(404, `${repo} is not a public repository`);
    return json(200, { repo, repoId: r.databaseId, discussions: r.hasDiscussionsEnabled, categories: r.discussionCategories.nodes }, { ...h, 'Cache-Control': 'no-store' });
  } catch (e) {
    if (e instanceof GhError && e.status === 404) {
      clearRepoTokens(repo);
      return json(404, { error: `not found: ${repo} must be public with the GitHub App installed` }, h);
    }
    console.error(`categories ${repo}: ${(e as Error).message}`);
    return json(502, { error: 'GitHub error' }, h);
  }
}

async function reviews(url: URL, env: Env): Promise<Response> {
  const h = { 'Access-Control-Allow-Origin': '*' };
  const repo = url.searchParams.get('repo') ?? '';
  const file = url.searchParams.get('file') ?? '';
  const category = url.searchParams.get('category') || 'General';
  if (!REPO_RE.test(repo)) return json(400, { error: 'invalid repo' }, h);
  if (!file || file.length > 300 || !FILE_RE.test(file)) return json(400, { error: 'invalid file' }, h);
  if (!CAT_RE.test(category)) return json(400, { error: 'invalid category' }, h);
  const cache: Cache | undefined = typeof caches !== 'undefined' ? (caches as any).default : undefined;
  const key = reviewsCacheKey(repo, category, file);
  const hit = await cache?.match(key).catch(() => undefined);
  if (hit) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300', ...h } });
  try {
    const body = JSON.stringify(await listReviews(env, repo, category, file));
    await cache?.put(key, new Response(body, { headers: { 'Cache-Control': 'public, max-age=300' } })).catch(() => {});
    return new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300', ...h } });
  } catch (e) {
    if (e instanceof GhError && e.status === 404) {
      clearRepoTokens(repo);
      return json(404, { error: `not found: the GitHub App must be installed on ${repo}, and the category must exist` }, h);
    }
    console.error(`reviews ${repo}: ${(e as Error).message}`);
    return json(502, { error: 'GitHub error' }, h);
  }
}

// ---- anonymous review submission, lookup & pass issuance -----------------------

function bearerToken(req: Request): string | undefined {
  const auth = req.headers.get('Authorization') ?? '';
  const m = /^Bearer\s+(\S+)$/i.exec(auth.trim());
  return m ? m[1] : undefined;
}

async function readJsonBounded(req: Request, maxBytes: number): Promise<any> {
  const cl = Number(req.headers.get('Content-Length'));
  if (Number.isFinite(cl) && cl > maxBytes) {
    throw new HttpError(413, 'payload_too_large', 'Request body is too large');
  }
  const reader = req.body?.getReader();
  if (!reader) return {};
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new HttpError(413, 'payload_too_large', 'Request body is too large');
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    buf.set(c, offset);
    offset += c.byteLength;
  }
  try {
    return JSON.parse(dec.decode(buf));
  } catch {
    throw new HttpError(400, 'invalid_json', 'Request body must be valid JSON');
  }
}

async function verifyGithubUser(token: string): Promise<number> {
  const r = await fetch(`${API}/user`, {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'User-Agent': UA, 'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (r.status === 401 || r.status === 403) throw new HttpError(401, 'unauthorized', 'GitHub authentication failed');
  if (!r.ok) throw new HttpError(502, 'github_error', 'Could not verify GitHub user');
  const u: any = await r.json().catch(() => ({}));
  if (!Number.isInteger(u?.id) || u.id <= 0 || u.type !== 'User') {
    throw new HttpError(401, 'unauthorized', 'Invalid GitHub user account');
  }
  return u.id;
}

async function authenticateAnonCaller(req: Request, env: Env, repo: string, repoId: number): Promise<string> {
  const token = bearerToken(req);
  if (!token) throw new HttpError(401, 'unauthorized', 'Missing authorization token');
  if (!env.ANON_ISSUER_PUBLIC_KEY) {
    throw new HttpError(503, 'anonymous_disabled', 'Anonymous pass verification is not configured');
  }
  const verified = await verifyAnonPass(env, token, repo, repoId);
  if (!verified) throw new HttpError(401, 'invalid_pass', 'Anonymous pass is invalid or expired');
  return `pass:${verified.sub}`;
}

/**
 * Sign-in side endpoint: exchanges a reviewer's GitHub user token for an Ed25519-signed
 * `anon_pass` JWT so `service:` never sees the GitHub token, user ID, or login.
 */
async function anonPassEndpoint(req: Request, env: Env): Promise<Response> {
  if (!env.SIGNIN_ANON_KEY || !env.ANON_ISSUER_PRIVATE_KEY) {
    return json(404, { error: 'not found' });
  }
  const o = req.headers.get('Origin') ?? '';
  let body: any;
  try {
    body = await readJsonBounded(req, 4096);
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.code, message: e.message });
    return json(400, { error: 'invalid_json' });
  }
  const repo = String(body?.repo ?? '');
  const repoId = Number(body?.repoId);
  if (!REPO_RE.test(repo) || !Number.isInteger(repoId) || repoId <= 0) {
    return json(400, { error: 'invalid_request', message: 'Valid repo and repoId are required' });
  }
  const cfg = await repoConfig(repo);
  if (!o || !(await allowed(env, repo, o, cfg))) {
    return json(403, { error: 'origin_not_allowed' });
  }
  const h = { ...cors(o), 'Cache-Control': 'private, no-store' };
  if (!cfg.anonymous) {
    return json(403, { error: 'anonymous_not_allowed', message: `Anonymous reviews are disabled for ${repo}` }, h);
  }
  const ghToken = bearerToken(req);
  if (!ghToken) return json(401, { error: 'unauthorized', message: 'Missing GitHub token' }, h);
  try {
    const userId = await verifyGithubUser(ghToken);
    const issued = await issueAnonPass(env, { repo, repoId, userId });
    return json(200, issued, h);
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.code, message: e.message }, h);
    return json(502, { error: 'issuer_error', message: 'Could not issue anonymous pass' }, h);
  }
}

interface ValidComment {
  blockId: string;
  label: string;
  quote: string;
  body: string;
}

interface ValidAnonReview {
  repo: string;
  category: string;
  file: string;
  paperTitle: string;
  paperUrl: string;
  version: string | null;
  commit: string | null;
  date: string | null;
  recommendation: Recommendation;
  coi: boolean;
  coiText: string;
  summary: string;
  comments: ValidComment[];
  expectedUpdatedAt: string | null;
}

function stripMarkers(s: string): string {
  return s.replace(OPR_MARKER_GLOBAL_RE, '');
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    u.search = '';
    u.hash = '';
    return u.toString();
  } catch {
    return '';
  }
}

function validateAnonPayload(body: any): ValidAnonReview {
  if (!body || typeof body !== 'object') throw new HttpError(400, 'invalid_request', 'Invalid request body');
  const repo = String(body.repo ?? '').trim();
  const category = String(body.category || 'General').trim();
  const file = String(body.file ?? '').trim();
  if (!REPO_RE.test(repo)) throw new HttpError(400, 'invalid_repo', 'Invalid repo');
  if (!file || file.length > 300 || !FILE_RE.test(file)) throw new HttpError(400, 'invalid_file', 'Invalid file');
  if (!CAT_RE.test(category)) throw new HttpError(400, 'invalid_category', 'Invalid category');

  const rec = String(body.recommendation ?? '').trim();
  if (!(RECS as readonly string[]).includes(rec)) throw new HttpError(400, 'invalid_recommendation', 'Invalid recommendation');

  const coi = body.coi === true;
  const coiText = coi ? stripMarkers(String(body.coiText ?? '')).trim() : '';
  if (coi && !coiText) throw new HttpError(400, 'invalid_coi', 'Competing interests description is required');
  if (coiText.length > 2000) throw new HttpError(400, 'invalid_coi', 'Competing interests text is too long');

  const summary = stripMarkers(String(body.summary ?? '')).replace(/\r\n/g, '\n').trim();
  const rawComments = Array.isArray(body.comments) ? body.comments : [];
  if (rawComments.length > MAX_COMMENTS) throw new HttpError(400, 'too_many_comments', 'Too many passage comments');

  const comments: ValidComment[] = [];
  for (const c of rawComments) {
    if (!c || typeof c !== 'object') continue;
    const blockId = String(c.blockId ?? '').trim();
    const cBody = stripMarkers(String(c.body ?? '')).replace(/\r\n/g, '\n').trim();
    if (!cBody) continue;
    if (!BLOCK_ID_RE.test(blockId)) throw new HttpError(400, 'invalid_comment', 'Invalid comment blockId');
    const label = stripMarkers(String(c.label ?? blockId)).replace(/\s+/g, ' ').trim().slice(0, 200) || blockId;
    const quote = stripMarkers(String(c.quote ?? '')).replace(/\s+/g, ' ').trim().slice(0, 400);
    comments.push({ blockId, label, quote, body: cBody });
  }

  let totalChars = summary.length;
  for (const c of comments) totalChars += c.body.length;
  if (totalChars < MIN_REVIEW_CHARS) {
    throw new HttpError(400, 'review_too_short', `Review must be at least ${MIN_REVIEW_CHARS} characters`);
  }

  const paperTitle = stripMarkers(String(body.paperTitle ?? file)).replace(/\s+/g, ' ').trim().slice(0, 300) || file;
  const paperUrl = sanitizeHttpUrl(body.paperUrl);
  const version = body.version ? String(body.version).trim().slice(0, 64) : null;
  const commit = body.commit && /^[0-9a-f]{7,40}$/i.test(String(body.commit).trim()) ? String(body.commit).trim() : null;
  const date = body.date ? String(body.date).trim().slice(0, 64) : null;
  const expectedUpdatedAt = typeof body.expectedUpdatedAt === 'string' && body.expectedUpdatedAt.trim() ? body.expectedUpdatedAt.trim() : null;

  return { repo, category, file, paperTitle, paperUrl, version, commit, date, recommendation: rec as Recommendation, coi, coiText, summary, comments, expectedUpdatedAt };
}

function cell(s: string): string {
  return String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
}

function buildAnonDiscussionTitle(p: ValidAnonReview, anonTag: string): string {
  const ver = p.version ? ` (v${p.version.replace(/^v/i, '')})` : '';
  return `Review by Anonymous (${anonTag}): ${p.paperTitle}${ver}`;
}

function buildAnonDiscussionBody(p: ValidAnonReview, anonId: string): string {
  const meta = {
    v: 1,
    file: p.file,
    url: p.paperUrl || null,
    version: p.version,
    commit: p.commit,
    recommendation: p.recommendation,
    coi: p.coi,
    coiText: p.coiText,
    anonymous: true,
    anonId,
  };
  const metaJson = JSON.stringify(meta).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  const verParts: string[] = [];
  if (p.version) verParts.push(p.version);
  if (p.commit) verParts.push(`\`${p.commit.slice(0, 7)}\``);
  if (p.date) verParts.push(p.date);

  const safeTitle = cell(p.paperTitle).replace(/([\[\]])/g, '\\$1');
  const href = p.paperUrl ? p.paperUrl.replace(/[()\s]/g, (c) => (c === '(' ? '%28' : c === ')' ? '%29' : '%20')) : '';
  const paperCell = href ? `[${safeTitle}](${href})` : safeTitle;

  const lines = [
    `<!-- quarto-opr ${metaJson} -->`,
    '| | |',
    '|---|---|',
    `| **Paper** | ${paperCell} |`,
  ];
  if (verParts.length) lines.push(`| **Version** | ${cell(verParts.join(' · '))} |`);
  lines.push(
    `| **Recommendation** | ${REC_BODY[p.recommendation]} |`,
    `| **Competing interests** | ${p.coi ? cell(p.coiText) : 'None declared'} |`,
    '',
    '<!-- quarto-opr:review -->',
    '',
  );

  const sections: string[] = [];
  if (p.summary) sections.push(p.summary);
  if (p.comments.length) {
    const clines = ['<!-- quarto-opr:comments -->', '### Inline comments', ''];
    for (const c of p.comments) {
      const cmeta = JSON.stringify({ blockId: c.blockId, label: c.label }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
      const labelEsc = c.label.replace(/([\[\]])/g, '\\$1');
      const link = `[¶ ${labelEsc}](${href}#${c.blockId})`;
      clines.push(`<!-- quarto-opr:comment ${cmeta} -->`);
      clines.push(`> ${link}`);
      if (c.quote) clines.push(`> ${c.quote}`);
      clines.push('');
      clines.push(c.body);
      clines.push('');
    }
    sections.push(clines.join('\n').replace(/\s+$/, ''));
  }

  const out = `${lines.join('\n')}${sections.join('\n\n')}\n`;
  if (out.length > MAX_DISCUSSION_BODY_CHARS) {
    throw new HttpError(400, 'review_too_long', 'Rendered review exceeds GitHub maximum Discussion length');
  }
  return out;
}

function buildChangeNote(beforeRec: string | null, after: ValidAnonReview): string {
  const ver: string[] = [];
  if (after.version) ver.push(after.version);
  if (after.commit) ver.push(`\`${after.commit.slice(0, 7)}\``);
  let s = `**Review updated**${ver.length ? ` to version ${ver.join(' · ')}` : ''}`;
  if (beforeRec && beforeRec !== after.recommendation && beforeRec in REC_BODY) {
    s += ` (recommendation: ${REC_BODY[beforeRec as Recommendation]} -> ${REC_BODY[after.recommendation]})`;
  }
  return `${s}.`;
}

async function findOwnedAnonDiscussion(
  env: Env,
  token: string,
  repo: string,
  info: RepoCategoryInfo,
  file: string,
  anonId: string,
  appSlug: string,
): Promise<any | null> {
  const nodes = await fetchCategoryDiscussions(token, repo, info.categoryId);
  for (const n of nodes) {
    if (!isVerifiedBotAuthor(n.author, appSlug, env)) continue;
    const meta = parseMeta(n.body);
    if (meta && meta.file === file && meta.anonymous === true && meta.anonId === anonId) {
      return n;
    }
  }
  return null;
}

async function myAnonymousReview(url: URL, env: Env, req: Request): Promise<Response> {
  const o = req.headers.get('Origin') ?? '';
  const repo = url.searchParams.get('repo') ?? '';
  const file = url.searchParams.get('file') ?? '';
  const category = url.searchParams.get('category') || 'General';
  if (!REPO_RE.test(repo)) return json(400, { error: 'invalid_repo' });
  if (!file || file.length > 300 || !FILE_RE.test(file)) return json(400, { error: 'invalid_file' });
  if (!CAT_RE.test(category)) return json(400, { error: 'invalid_category' });

  const cfg = await repoConfig(repo);
  if (!o || !(await allowed(env, repo, o, cfg))) return json(403, { error: 'origin_not_allowed' });
  const h = { ...cors(o), 'Cache-Control': 'private, no-store' };
  if (!cfg.anonymous) return json(403, { error: 'anonymous_not_allowed' }, h);

  try {
    const token = await installToken(env, repo, 'read');
    const info = await resolveRepoCategory(token, repo, category, true);
    const subject = await authenticateAnonCaller(req, env, repo, info.databaseId);
    const appSlug = await getAppSlug(env);
    if (!appSlug) throw new HttpError(502, 'app_identity_unavailable', 'Could not verify GitHub App identity');

    const anonId = await deriveAnonId(env, info.databaseId, file, subject);
    const anonTag = anonId.slice(0, 8);
    const d = await findOwnedAnonDiscussion(env, token, repo, info, file, anonId, appSlug);
    return json(
      200,
      {
        anonTag,
        reviewerKey: `anon:${anonId}`,
        discussion: d ? { id: d.id, number: d.number, url: d.url, updatedAt: d.updatedAt, locked: !!d.locked, body: d.body ?? '' } : null,
      },
      h,
    );
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.code, message: e.message }, h);
    if (e instanceof GhError && e.status === 404) {
      clearRepoTokens(repo);
      return json(404, { error: 'not_found', message: `Repository ${repo} or category "${category}" not found` }, h);
    }
    console.error(`reviews/anonymous/mine ${repo}: ${(e as Error).message}`);
    return json(502, { error: 'github_error', message: 'GitHub error' }, h);
  }
}

async function submitAnonymousReview(req: Request, env: Env): Promise<Response> {
  const o = req.headers.get('Origin') ?? '';
  let raw: any;
  try {
    raw = await readJsonBounded(req, MAX_ANON_REQUEST_BYTES);
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.code, message: e.message });
    return json(400, { error: 'invalid_json' });
  }

  const repo = String(raw?.repo ?? '').trim();
  if (!REPO_RE.test(repo)) return json(400, { error: 'invalid_repo' });

  const cfg = await repoConfig(repo);
  if (!o || !(await allowed(env, repo, o, cfg))) return json(403, { error: 'origin_not_allowed' });
  const h = { ...cors(o), 'Cache-Control': 'private, no-store' };
  if (!cfg.anonymous) return json(403, { error: 'anonymous_not_allowed', message: `Anonymous reviews are disabled for ${repo}` }, h);

  try {
    const payload = validateAnonPayload(raw);
    const token = await installToken(env, payload.repo, 'write');
    const info = await resolveRepoCategory(token, payload.repo, payload.category, true);
    const subject = await authenticateAnonCaller(req, env, payload.repo, info.databaseId);
    const appSlug = await getAppSlug(env);
    if (!appSlug) throw new HttpError(502, 'app_identity_unavailable', 'Could not verify GitHub App identity');

    const anonId = await deriveAnonId(env, info.databaseId, payload.file, subject);
    const anonTag = anonId.slice(0, 8);
    const title = buildAnonDiscussionTitle(payload, anonTag);
    const body = buildAnonDiscussionBody(payload, anonId);

    const existing = await findOwnedAnonDiscussion(env, token, payload.repo, info, payload.file, anonId, appSlug);

    let disc: any;
    let updated = false;
    let changeNotePosted = false;

    if (existing) {
      if (existing.locked) {
        return json(409, { error: 'discussion_locked', message: 'This review discussion is locked on GitHub' }, h);
      }
      if (payload.expectedUpdatedAt && existing.updatedAt && payload.expectedUpdatedAt !== existing.updatedAt) {
        return json(409, { error: 'stale_review', message: 'Your anonymous review was updated elsewhere. Reload before saving.' }, h);
      }
      updated = true;
      if (typeof existing.body === 'string' && existing.body.trim() === body.trim()) {
        disc = existing;
      } else {
        const prevMeta = parseMeta(existing.body);
        const res = await gql(token, M_UPDATE_DISCUSSION, {
          input: { discussionId: existing.id, title, body },
        });
        disc = res?.updateDiscussion?.discussion ?? existing;
        try {
          await gql(token, M_ADD_COMMENT, {
            input: { discussionId: disc.id, body: buildChangeNote(prevMeta?.recommendation ?? null, payload) },
          });
          changeNotePosted = true;
        } catch {
          changeNotePosted = false;
        }
      }
    } else {
      const res = await gql(token, M_CREATE_DISCUSSION, {
        input: { repositoryId: info.repoNodeId, categoryId: info.categoryId, title, body },
      });
      disc = res?.createDiscussion?.discussion;
      if (!disc?.id) throw new HttpError(502, 'create_failed', 'GitHub did not return the created discussion');
    }

    await invalidateReviewsCache(payload.repo, info, payload.category, payload.file);

    const nowIso = disc.updatedAt || new Date().toISOString();
    const review = {
      login: `Anonymous (${anonTag})`,
      avatar: '',
      anonymous: true,
      anonTag,
      reviewerKey: `anon:${anonId}`,
      url: disc.url,
      number: disc.number,
      recommendation: payload.recommendation,
      coi: payload.coi,
      coiText: payload.coiText,
      version: payload.version,
      commit: payload.commit,
      created: disc.createdAt ?? nowIso,
      updated: nowIso,
      replies: 0,
      body,
    };

    return json(
      updated ? 200 : 201,
      {
        id: disc.id,
        number: disc.number,
        url: disc.url,
        updated,
        updatedAt: nowIso,
        changeNotePosted,
        anonymous: true,
        anonTag,
        reviewerKey: `anon:${anonId}`,
        review,
      },
      h,
    );
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.code, message: e.message }, h);
    if (e instanceof GhError && e.status === 404) {
      clearRepoTokens(repo);
      return json(404, { error: 'not_found', message: `Repository ${repo} or category not found, or App not installed` }, h);
    }
    if (e instanceof GhError && e.status === 403) {
      return json(403, { error: 'forbidden', message: `The GitHub App does not have Discussions write access on ${repo}` }, h);
    }
    console.error(`reviews/anonymous ${repo}: ${(e as Error).message}`);
    return json(502, { error: 'github_error', message: 'Could not post anonymous review' }, h);
  }
}

// ---- router --------------------------------------------------------------------

const isJsonRoute = (p: string) =>
  p.startsWith('/auth/refresh') || p.startsWith('/reviews') || p.startsWith('/categories') || p.startsWith('/anon/');

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    try {
      if (req.method === 'OPTIONS') {
        const o = req.headers.get('Origin');
        return new Response(null, { status: 204, headers: o ? cors(o) : {} });
      }
      if (url.pathname === '/healthz' && req.method === 'GET') return new Response('ok', { headers: { 'Content-Type': 'text/plain' } });
      if (url.pathname === '/reviews' && req.method === 'GET') return await reviews(url, env);
      if (url.pathname === '/reviews/anonymous' && req.method === 'POST') return await submitAnonymousReview(req, env);
      if (url.pathname === '/reviews/anonymous/mine' && req.method === 'GET') return await myAnonymousReview(url, env, req);
      if (url.pathname === '/anon/pass' && req.method === 'POST') return await anonPassEndpoint(req, env);
      if (url.pathname === '/categories' && req.method === 'GET') return await categories(url, env);
      if (url.pathname === '/auth/login' && req.method === 'GET') return await login(url, env);
      if (url.pathname === '/auth/callback' && req.method === 'GET') return await callback(url, env);
      if (url.pathname === '/auth/refresh' && req.method === 'POST') return await refresh(req, env);
      return new Response('not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    } catch (e) {
      console.error(`${req.method} ${url.pathname}: ${(e as Error).message}`);
      return isJsonRoute(url.pathname) ? json(500, { error: 'internal_error' }) : html(500, 'Something went wrong', '<p>Please try again.</p>');
    }
  },
};
