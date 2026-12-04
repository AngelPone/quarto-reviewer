import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { parseOrigins } from '../src/index.ts';

const env = { GITHUB_CLIENT_ID: 'cid', GITHUB_CLIENT_SECRET: 'sec', STATE_KEY: 'k'.repeat(32), ALLOWED_ORIGINS: 'https://paper.example.org', GITHUB_APP_ID: '123', GITHUB_APP_PRIVATE_KEY: '' };
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
const pkcs8 = Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64');
env.GITHUB_APP_PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----\\n${pkcs8}\\n-----END PRIVATE KEY-----`; // with literal \\n escapes
const W = 'https://worker.test';
const call = (path: string, init?: RequestInit) => worker.fetch(new Request(W + path, init), env);

const realFetch = globalThis.fetch;
let calls: string[] = [];
function mock(routes: Record<string, () => Response>) {
  calls = [];
  globalThis.fetch = (async (input: any) => {
    const u = String(input?.url ?? input);
    calls.push(u);
    const f = Object.entries(routes).find(([k]) => u.startsWith(k));
    return f ? f[1]() : new Response('not found', { status: 404 });
  }) as typeof fetch;
}
afterEach(() => {
  globalThis.fetch = realFetch;
});

const loginPath = (ret: string, repo = 'o/r') => `/auth/login?repo=${encodeURIComponent(repo)}&return=${encodeURIComponent(ret)}`;
const stateOf = async (ret = 'https://paper.example.org/a.html#x') => new URL((await call(loginPath(ret))).headers.get('location')!).searchParams.get('state')!;

test('healthz', async () => {
  const r = await call('/healthz');
  assert.equal(r.status, 200);
  assert.equal(await r.text(), 'ok');
});

test('login rejects a disallowed origin (and escapes the page)', async () => {
  mock({});
  const r = await call(loginPath('https://evil.example/<script>'));
  assert.equal(r.status, 403);
  assert.ok(!(await r.text()).includes('<script>'));
});

test('login rejects a bad repo', async () => {
  assert.equal((await call(loginPath('http://localhost:4200/', 'a/b/c'))).status, 400);
});

test('login allows origins from the repo file', async () => {
  mock({ 'https://raw.githubusercontent.com/o/r/HEAD/.github/quarto-opr.yml': () => new Response('origins:\n  - "https://other.example/"\n') });
  assert.equal((await call(loginPath('https://other.example/p'))).status, 302);
});

test('login redirects to GitHub with a signed state and no hash', async () => {
  const r = await call(loginPath('https://paper.example.org/a.html#frag'));
  assert.equal(r.status, 302);
  const u = new URL(r.headers.get('location')!);
  assert.equal(u.origin + u.pathname, 'https://github.com/login/oauth/authorize');
  assert.equal(u.searchParams.get('client_id'), 'cid');
  assert.equal(u.searchParams.get('allow_signup'), 'true');
  assert.equal(u.searchParams.get('redirect_uri'), `${W}/auth/callback`);
  const [body, sig] = u.searchParams.get('state')!.split('.');
  assert.ok(sig.length > 20);
  const s = JSON.parse(Buffer.from(body, 'base64url').toString());
  assert.equal(s.ret, 'https://paper.example.org/a.html');
  assert.equal(s.repo, 'o/r');
  assert.ok(s.exp > Date.now() && s.exp <= Date.now() + 600_000);
});

test('callback rejects tampered state', async () => {
  const [body, sig] = (await stateOf()).split('.');
  const forged = Buffer.from(JSON.stringify({ ret: 'https://evil.example/', repo: 'o/r', exp: Date.now() + 1e6 })).toString('base64url');
  for (const st of [`${forged}.${sig}`, `${body}.${sig.slice(0, -2)}AA`, 'garbage', '']) {
    const r = await call(`/auth/callback?code=c&state=${st}`);
    assert.equal(r.status, 400);
    assert.equal(r.headers.get('location'), null);
  }
});

test('callback rejects expired state', async () => {
  const state = await stateOf();
  const real = Date.now;
  Date.now = () => real() + 601_000;
  try {
    assert.equal((await call(`/auth/callback?code=c&state=${state}`)).status, 400);
  } finally {
    Date.now = real;
  }
});

test('callback exchanges the code and returns the fragment', async () => {
  mock({
    'https://github.com/login/oauth/access_token': () => Response.json({ access_token: 'at', refresh_token: 'rt', expires_in: 28800 }),
    'https://api.github.com/user': () => Response.json({ login: 'octo' }),
  });
  const r = await call(`/auth/callback?code=c&state=${await stateOf()}`);
  assert.equal(r.status, 302);
  const u = new URL(r.headers.get('location')!);
  assert.equal(u.origin + u.pathname, 'https://paper.example.org/a.html');
  const h = new URLSearchParams(u.hash.slice(1));
  assert.equal(h.get('rv-token'), 'at');
  assert.equal(h.get('rv-refresh'), 'rt');
  assert.equal(h.get('rv-login'), 'octo');
  assert.ok(Number(h.get('rv-expires')) > Date.now());
});

test('callback returns rv-error=denied', async () => {
  const r = await call(`/auth/callback?error=access_denied&state=${await stateOf()}`);
  assert.equal(r.status, 302);
  assert.equal(new URL(r.headers.get('location')!).hash, '#rv-error=denied');
});

test('refresh rejects a bad origin without CORS headers', async () => {
  mock({});
  const r = await call('/auth/refresh', { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: JSON.stringify({ repo: 'o/r', refresh_token: 'rt' }) });
  assert.equal(r.status, 403);
  assert.equal(r.headers.get('access-control-allow-origin'), null);
});

test('refresh works for an allowed origin', async () => {
  mock({ 'https://github.com/login/oauth/access_token': () => Response.json({ access_token: 'at2', refresh_token: 'rt2', expires_in: 60 }) });
  const r = await call('/auth/refresh', { method: 'POST', headers: { Origin: 'http://localhost:4200' }, body: JSON.stringify({ repo: 'o/r', refresh_token: 'rt' }) });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), 'http://localhost:4200');
  const j: any = await r.json();
  assert.equal(j.access_token, 'at2');
  assert.equal(j.refresh_token, 'rt2');
});

test('preflight', async () => {
  const r = await call('/auth/refresh', { method: 'OPTIONS', headers: { Origin: 'https://paper.example.org' } });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://paper.example.org');
});

test('parseOrigins', () => {
  assert.deepEqual(parseOrigins('# c\norigins:\n  - https://a.org/x # hi\n  - "http://b.org:8080"\n\nother: 1\n  - https://no.org\n'), ['https://a.org', 'http://b.org:8080']);
  assert.deepEqual(parseOrigins("origins: ['https://a.org', https://b.org]"), ['https://a.org', 'https://b.org']);
  assert.deepEqual(parseOrigins('x: 1'), []);
});

const meta = (file: string, rec = 'minor', extra: Record<string, unknown> = {}) =>
  `<!-- quarto-opr ${JSON.stringify({ v: 1, file, recommendation: rec, ...extra })} -->\n| | |\n\n<!-- quarto-opr:review -->\n\nReview body text.\n`;
const node = (n: number, login: string, body: string, updatedAt = '2026-01-01T00:00:00Z', replies = 0) => ({
  number: n, url: `https://github.com/o/r/discussions/${n}`, createdAt: updatedAt, updatedAt, body,
  comments: { totalCount: replies },
  author: { login, avatarUrl: `https://a/${login}` },
});
function ghMock(nodes: unknown[], opts: { installed?: boolean; cats?: unknown[] } = {}) {
  mock({
    'https://api.github.com/repos/o/r/installation': () => (opts.installed === false ? new Response('{"message":"Not Found"}', { status: 404 }) : Response.json({ id: 7 })),
    'https://api.github.com/app/installations/7/access_tokens': () => Response.json({ token: 'it', expires_at: new Date(Date.now() + 3600_000).toISOString() }),
    'https://api.github.com/graphql': () => Response.json({ data: { repository: { discussionCategories: { nodes: opts.cats ?? [{ id: 'C1', name: 'Reviews', slug: 'reviews' }] }, discussions: { nodes } } } }),
  });
}

test('reviews: counts, dedupes per author and filters by file', async () => {
  const legacyMeta = `<!-- quarto-reviewer ${JSON.stringify({ v: 1, file: 'paper.qmd', recommendation: 'accept' })} -->\n| | |\n\n<!-- quarto-reviewer:review -->\n\nLegacy review.\n`;
  ghMock([
    node(5, 'ann', meta('paper.qmd', 'major', { coi: true, coiText: 'Advisor', version: '0.2' }), '2026-01-02T00:00:00Z', 3),
    node(4, 'bob', meta('other.qmd')),
    node(3, 'ann', meta('paper.qmd')),
    node(2, 'cy', 'no metadata'),
    node(1, 'dee', legacyMeta),
  ]);
  const r = await call('/reviews?repo=o/r&file=paper.qmd&category=reviews');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const j: any = await r.json();
  assert.equal(j.count, 2);
  assert.deepEqual(j.reviewers.map((x: any) => [x.login, x.number, x.recommendation]), [['ann', 5, 'major'], ['dee', 1, 'accept']]);
  assert.equal(j.reviewers[0].avatar, 'https://a/ann');
  assert.equal(j.reviewers[0].coi, true);
  assert.equal(j.reviewers[0].coiText, 'Advisor');
  assert.equal(j.reviewers[0].version, '0.2');
  assert.equal(j.reviewers[0].replies, 3);
  assert.ok(j.reviewers[0].body.includes('Review body text.'));
  assert.ok(j.reviewers[1].body.includes('Legacy review.'));
});

test('reviews: category not found is 404', async () => {
  ghMock([], { cats: [{ id: 'C2', name: 'Other', slug: 'other' }] });
  const r = await call('/reviews?repo=o/r&file=paper.qmd&category=Nope');
  assert.equal(r.status, 404);
  assert.ok(((await r.json()) as any).error);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
});

test('reviews: App not installed is 404', async () => {
  ghMock([], { installed: false });
  assert.equal((await call('/reviews?repo=o/r&file=paper.qmd')).status, 404);
});

test('reviews: validates repo and file', async () => {
  assert.equal((await call('/reviews?repo=bad&file=a.qmd')).status, 400);
  assert.equal((await call('/reviews?repo=o/r')).status, 400);
  assert.equal((await call('/reviews?repo=o/r&file=../x.qmd')).status, 400);
  assert.equal((await call('/reviews?repo=o/r&file=/etc/x')).status, 400);
});

test('categories: lists the repo id and discussion categories', async () => {
  mock({
    'https://api.github.com/repos/o/r/installation': () => Response.json({ id: 7 }),
    'https://api.github.com/app/installations/7/access_tokens': () => Response.json({ token: 'it', expires_at: new Date(Date.now() + 3600_000).toISOString() }),
    'https://api.github.com/graphql': () => Response.json({ data: { repository: { databaseId: 42, isPrivate: false, hasDiscussionsEnabled: true, discussionCategories: { nodes: [{ name: 'General', slug: 'general', emoji: ':speech_balloon:', description: '' }] } } } }),
  });
  const r = await call('/categories?repo=o/r');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const j: any = await r.json();
  assert.equal(j.repoId, 42);
  assert.deepEqual(j.categories.map((c: any) => c.name), ['General']);
});

test('categories: validates repo', async () => {
  assert.equal((await call('/categories?repo=bad')).status, 400);
});
