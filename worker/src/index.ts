// Stateless GitHub App worker for quarto-opr: the OAuth code->token
// exchange and refresh (they need the client secret), and a public, cached
// review index per paper (installation token). Writing reviews happens in the
// browser against api.github.com with the reader's own token.

export interface Env {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  STATE_KEY: string;
  ALLOWED_ORIGINS?: string;
  GITHUB_APP_ID: string;
  GITHUB_APP_PRIVATE_KEY: string; // PKCS#8 PEM; `\n` escapes allowed
}

const UA = 'quarto-opr-worker';
const REPO_RE = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;
const STATE_TTL = 600_000;
const ORIGINS_TTL = 300;

const enc = new TextEncoder();
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const page = (title: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 16px}</style></head><body><h1>${esc(title)}</h1>${body}</body></html>`;

const html = (status: number, title: string, body: string) =>
  new Response(page(title, body), { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });
const redirect = (to: string) => new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } });

// ---- state: base64url(JSON) "." base64url(HMAC-SHA256) ----------------------

const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const u = typeof b === 'string' ? enc.encode(b) : new Uint8Array(b);
  let s = '';
  for (const c of u) s += String.fromCharCode(c);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

const hmac = async (key: string, data: string) =>
  new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(data)));

function equal(a: Uint8Array, b: Uint8Array): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return d === 0;
}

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
    const s = JSON.parse(new TextDecoder().decode(unb64url(body)));
    if (typeof s?.ret !== 'string' || typeof s?.repo !== 'string' || typeof s?.exp !== 'number' || s.exp < Date.now()) return undefined;
    return s;
  } catch {
    return undefined;
  }
}

// ---- allowed origins ------------------------------------------------------------

const origin = (s: string): string | undefined => {
  try {
    const o = new URL(s).origin;
    return o === 'null' ? undefined : o;
  } catch {
    return undefined;
  }
};
const isLocal = (o: string) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);

/** The `origins:` list (block or inline) of a tiny YAML file. */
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

async function repoOrigins(repo: string): Promise<string[]> {
  const url = `https://raw.githubusercontent.com/${repo}/HEAD/.github/quarto-opr.yml`;
  const cache: Cache | undefined = typeof caches !== 'undefined' ? (caches as any).default : undefined;
  const hit = await cache?.match(url).catch(() => undefined);
  if (hit) return hit.json();
  let list: string[] = [];
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (r.ok) list = parseOrigins(await r.text());
  } catch {}
  await cache?.put(url, new Response(JSON.stringify(list), { headers: { 'Cache-Control': `public, max-age=${ORIGINS_TTL}` } })).catch(() => {});
  return list;
}

async function allowed(env: Env, repo: string, o: string): Promise<boolean> {
  if (isLocal(o)) return true;
  if ((env.ALLOWED_ORIGINS ?? '').split(',').some((s) => origin(s.trim()) === o)) return true;
  return (await repoOrigins(repo)).includes(o);
}

const cors = (o: string) => ({
  'Access-Control-Allow-Origin': o,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '600',
  Vary: 'Origin',
});

// ---- GitHub -----------------------------------------------------------------------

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

// ---- routes -----------------------------------------------------------------------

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
    return html(403, 'Cannot sign in', `<p><code>${esc(back.origin)}</code> is not an allowed origin for <code>${esc(repo)}</code>. Add it to <code>origins:</code> in <code>.github/quarto-opr.yml</code> in that repository.</p>`);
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
    const r = await fetch('https://api.github.com/user', {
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

// ---- public review index (GET /reviews) -------------------------------------------

const API = 'https://api.github.com';
const FILE_RE = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[^\\\0\s][^\\\0]*$/;
const CAT_RE = /^[^\0\n]{1,100}$/;
const tokens = new Map<string, { token: string; expires: number }>();

/** A 9-minute App JWT (RS256), backdated a minute for clock drift. */
async function appJwt(env: Env): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const pem = env.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, '\n');
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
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
  if (!r.ok) throw new GhError(r.status, `${method} ${path}: ${r.status} ${j?.message ?? ''}`);
  return j;
}

/** Installation token for a repo, cached until five minutes before it expires. */
async function installToken(env: Env, repo: string): Promise<string> {
  const hit = tokens.get(repo);
  if (hit && hit.expires - Date.now() > 300_000) return hit.token;
  const jwt = await appJwt(env);
  const inst = await gh(jwt, 'GET', `/repos/${repo}/installation`);
  const t = await gh(jwt, 'POST', `/app/installations/${inst.id}/access_tokens`);
  tokens.set(repo, { token: t.token, expires: Date.parse(t.expires_at) });
  return t.token;
}

const META_RE = /^\s*<!--\s*quarto-(?:opr|reviewer)\s+(\{.*?\})\s*-->/;

async function listReviews(env: Env, repo: string, category: string, file: string) {
  const token = await installToken(env, repo);
  const [owner, name] = repo.split('/');
  const q = (query: string, variables: object) => gh(token, 'POST', '/graphql', { query, variables }).then((j) => {
    if (j.errors?.length) throw new GhError(j.errors.some((e: any) => e.type === 'NOT_FOUND') ? 404 : 502, String(j.errors[0].message));
    return j.data;
  });
  const cats = await q('query($o:String!,$n:String!){repository(owner:$o,name:$n){isPrivate discussionCategories(first:50){nodes{id name slug}}}}', { o: owner, n: name });
  // The index is public: never expose a private repository's reviews.
  if (!cats.repository || cats.repository.isPrivate) throw new GhError(404, `${repo} is not a public repository`);
  const want = category.toLowerCase();
  const cat = cats.repository?.discussionCategories?.nodes?.find((c: any) => c.name.toLowerCase() === want || c.slug.toLowerCase() === want);
  if (!cat) throw new GhError(404, `discussion category "${category}" not found in ${repo}`);
  const d = await q(
    'query($o:String!,$n:String!,$c:ID!){repository(owner:$o,name:$n){discussions(first:100,categoryId:$c,orderBy:{field:UPDATED_AT,direction:DESC}){nodes{number url createdAt updatedAt body comments{totalCount} author{login avatarUrl}}}}}',
    { o: owner, n: name, c: cat.id },
  );
  const seen = new Set<string>();
  const reviewers: object[] = [];
  for (const n of d.repository?.discussions?.nodes ?? []) {
    let meta: any;
    try {
      const m = META_RE.exec(n.body ?? '');
      meta = m && JSON.parse(m[1]);
    } catch {}
    if (!meta || meta.file !== file || !n.author?.login || seen.has(n.author.login)) continue;
    seen.add(n.author.login);
    reviewers.push({
      login: n.author.login,
      avatar: n.author.avatarUrl,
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
  return { count: reviewers.length, reviewers };
}

/** Public repository facts the configurator needs: numeric id and discussion categories. */
async function categories(url: URL, env: Env): Promise<Response> {
  const h = { 'Access-Control-Allow-Origin': '*' };
  const repo = url.searchParams.get('repo') ?? '';
  if (!REPO_RE.test(repo)) return json(400, { error: 'invalid repo' }, h);
  try {
    const token = await installToken(env, repo);
    const [owner, name] = repo.split('/');
    const j = await gh(token, 'POST', '/graphql', {
      query: 'query($o:String!,$n:String!){repository(owner:$o,name:$n){databaseId isPrivate hasDiscussionsEnabled discussionCategories(first:50){nodes{name slug emoji description}}}}',
      variables: { o: owner, n: name },
    });
    const r = j.data?.repository;
    if (!r || r.isPrivate) throw new GhError(404, `${repo} is not a public repository`);
    return json(200, { repo, repoId: r.databaseId, discussions: r.hasDiscussionsEnabled, categories: r.discussionCategories.nodes }, { ...h, 'Cache-Control': 'no-store' });
  } catch (e) {
    if (e instanceof GhError && e.status === 404) {
      tokens.delete(repo);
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
  const key = `https://reviews.invalid/${encodeURIComponent(repo)}/${encodeURIComponent(category.toLowerCase())}/${encodeURIComponent(file)}`;
  const hit = await cache?.match(key).catch(() => undefined);
  if (hit) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300', ...h } });
  try {
    const body = JSON.stringify(await listReviews(env, repo, category, file));
    await cache?.put(key, new Response(body, { headers: { 'Cache-Control': 'public, max-age=300' } })).catch(() => {});
    return new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300', ...h } });
  } catch (e) {
    if (e instanceof GhError && e.status === 404) {
      tokens.delete(repo);
      return json(404, { error: `not found: the GitHub App must be installed on ${repo}, and the category must exist` }, h);
    }
    console.error(`reviews ${repo}: ${(e as Error).message}`);
    return json(502, { error: 'GitHub error' }, h);
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    try {
      if (req.method === 'OPTIONS') {
        // Preflight grants nothing by itself; POST /auth/refresh checks the origin.
        const o = req.headers.get('Origin');
        return new Response(null, { status: 204, headers: o ? cors(o) : {} });
      }
      if (url.pathname === '/healthz' && req.method === 'GET') return new Response('ok', { headers: { 'Content-Type': 'text/plain' } });
      if (url.pathname === '/reviews' && req.method === 'GET') return await reviews(url, env);
      if (url.pathname === '/categories' && req.method === 'GET') return await categories(url, env);
      if (url.pathname === '/auth/login' && req.method === 'GET') return await login(url, env);
      if (url.pathname === '/auth/callback' && req.method === 'GET') return await callback(url, env);
      if (url.pathname === '/auth/refresh' && req.method === 'POST') return await refresh(req, env);
      return new Response('not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    } catch (e) {
      console.error(`${req.method} ${url.pathname}: ${(e as Error).message}`);
      return url.pathname.startsWith('/auth/refresh') ? json(500, { error: 'internal error' }) : html(500, 'Something went wrong', '<p>Please try again.</p>');
    }
  },
};
