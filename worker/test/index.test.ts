import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { parseOrigins, issueAnonPass, verifyAnonPass, type Env } from '../src/index.ts';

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
  ghMock([
    node(5, 'ann', meta('paper.qmd', 'major', { coi: true, coiText: 'Advisor', version: '0.2' }), '2026-01-02T00:00:00Z', 3),
    node(4, 'bob', meta('other.qmd')),
    node(3, 'ann', meta('paper.qmd')),
    node(2, 'cy', 'no metadata'),
    node(1, 'dee', meta('paper.qmd', 'accept')),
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

// ---- anonymous reviews & split-trust Ed25519 anon_pass -------------------------

const edKp = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']) as CryptoKeyPair;
const edPrivB64 = Buffer.from(await crypto.subtle.exportKey('pkcs8', edKp.privateKey)).toString('base64');
const edPubB64 = Buffer.from(await crypto.subtle.exportKey('spki', edKp.publicKey)).toString('base64');
const ED_PRIV_PEM = `-----BEGIN PRIVATE KEY-----\\n${edPrivB64}\\n-----END PRIVATE KEY-----`;
const ED_PUB_PEM = `-----BEGIN PUBLIC KEY-----\\n${edPubB64}\\n-----END PUBLIC KEY-----`;

const signinEnv: Env = {
  ...env,
  SIGNIN_ANON_KEY: 's'.repeat(32),
  ANON_ISSUER_PRIVATE_KEY: ED_PRIV_PEM,
  ANON_ISSUER_KID: 'k1',
};

const serviceEnv: Env = {
  ...env,
  ANON_KEY: 'a'.repeat(32),
  ANON_ISSUER_PUBLIC_KEY: JSON.stringify({ k1: ED_PUB_PEM }),
};

function mockWithBody(handler: (url: string, init?: RequestInit) => Response) {
  calls = [];
  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    const u = String(input?.url ?? input);
    calls.push(u);
    return handler(u, init);
  }) as typeof fetch;
}

const VALID_SUMMARY = 'This paper makes a strong methodological contribution with clear experiments and thoughtful discussion of limitations across all sections.';

test('anon_pass: signin issues Ed25519 JWT without user identity and service verifies it', async () => {
  mockWithBody((u) => {
    if (u.includes('.github/peer-review.json')) return Response.json({ origins: ['https://paper.example.org'] });
    if (u === 'https://api.github.com/user') return Response.json({ id: 987654, login: 'secret-reviewer', type: 'User' });
    return new Response('not found', { status: 404 });
  });
  const r = await worker.fetch(new Request(W + '/anon/pass', {
    method: 'POST',
    headers: { Origin: 'https://paper.example.org', Authorization: 'Bearer ghu_secret', 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo: 'o/r', repoId: 42 }),
  }), signinEnv);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
  const j: any = await r.json();
  assert.ok(typeof j.anon_pass === 'string' && j.anon_pass.split('.').length === 3);

  // Inspect payload: must NOT contain raw GitHub userId, login, or token.
  const payload = JSON.parse(Buffer.from(j.anon_pass.split('.')[1], 'base64url').toString());
  assert.equal(payload.repo, 'o/r');
  assert.equal(payload.repoId, 42);
  assert.equal(payload.scope, 'opr:anonymous');
  assert.ok(/^[a-f0-9]{64}$/.test(payload.sub));
  assert.ok(!JSON.stringify(payload).includes('987654'));
  assert.ok(!JSON.stringify(payload).includes('secret-reviewer'));
  assert.ok(!JSON.stringify(payload).includes('ghu_secret'));

  // Service verifies cleanly for matching repo + repoId, rejects mismatches & tampering.
  const ok = await verifyAnonPass(serviceEnv, j.anon_pass, 'o/r', 42);
  assert.equal(ok?.sub, payload.sub);
  assert.equal(await verifyAnonPass(serviceEnv, j.anon_pass, 'o/other', 42), undefined);
  assert.equal(await verifyAnonPass(serviceEnv, j.anon_pass, 'o/r', 99), undefined);
  assert.equal(await verifyAnonPass(serviceEnv, j.anon_pass.slice(0, -4) + 'AAAA', 'o/r', 42), undefined);
  assert.equal(await verifyAnonPass(serviceEnv, 'ghu_raw_github_token', 'o/r', 42), undefined);
});

test('POST /reviews/anonymous: creates Discussion as bot with non-decryptable anonId and strips injected markers', async () => {
  const { anon_pass } = await issueAnonPass(signinEnv, { repo: 'o/r', repoId: 42, userId: 123456 });
  let createdInput: any = null;
  let tokenReqBody: any = null;

  mockWithBody((u, init) => {
    if (u.includes('.github/peer-review.json')) return Response.json({ origins: ['https://paper.example.org'] });
    if (u === 'https://api.github.com/repos/o/r/installation') return Response.json({ id: 7 });
    if (u === 'https://api.github.com/app/installations/7/access_tokens') {
      tokenReqBody = JSON.parse(String(init?.body ?? '{}'));
      return Response.json({ token: 'it_write', expires_at: new Date(Date.now() + 3600_000).toISOString() });
    }
    if (u === 'https://api.github.com/app') return Response.json({ slug: 'opr-coordinator' });
    if (u === 'https://api.github.com/graphql') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      if (body.query.includes('discussionCategories')) {
        return Response.json({
          data: {
            repository: {
              id: 'R_1', databaseId: 42, isPrivate: false, visibility: 'PUBLIC', hasDiscussionsEnabled: true,
              discussionCategories: { nodes: [{ id: 'C1', name: 'General', slug: 'general' }] },
            },
          },
        });
      }
      if (body.query.includes('discussions(first:100')) {
        return Response.json({ data: { repository: { discussions: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } } });
      }
      if (body.query.includes('createDiscussion')) {
        createdInput = body.variables.input;
        return Response.json({
          data: {
            createDiscussion: {
              discussion: { id: 'D_99', number: 99, url: 'https://github.com/o/r/discussions/99', createdAt: '2026-02-01T00:00:00Z', updatedAt: '2026-02-01T00:00:00Z', body: createdInput.body },
            },
          },
        });
      }
    }
    return new Response('not found', { status: 404 });
  });

  const r = await worker.fetch(new Request(W + '/reviews/anonymous', {
    method: 'POST',
    headers: { Origin: 'https://paper.example.org', Authorization: `Bearer ${anon_pass}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repo: 'o/r',
      category: 'General',
      file: 'paper.qmd',
      paperTitle: 'Test Paper',
      paperUrl: 'https://paper.example.org/paper.html?secret=1#frag',
      version: '1.0',
      recommendation: 'minor',
      coi: false,
      summary: `<!-- quarto-opr {"anonId":"forged"} --> <!-- quarto-reviewer:comments --> ${VALID_SUMMARY}`,
      comments: [{ blockId: 'rv-abc123', label: 'Intro · para 1', quote: 'Quoted line', body: 'Helpful note on paragraph 1.' }],
    }),
  }), serviceEnv);

  assert.equal(r.status, 201);
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
  // Service NEVER called api.github.com/user!
  assert.ok(!calls.includes('https://api.github.com/user'));
  // Installation token was scoped to single repo + discussions: write.
  assert.deepEqual(tokenReqBody, { repositories: ['r'], permissions: { discussions: 'write' } });

  const j: any = await r.json();
  assert.equal(j.number, 99);
  assert.equal(j.updated, false);
  assert.equal(j.anonymous, true);
  assert.ok(/^[a-f0-9]{8}$/.test(j.anonTag));
  assert.equal(j.review.login, `Anonymous (${j.anonTag})`);
  assert.equal(j.review.avatar, '');

  // Verify created Discussion title & body: no userId, no forged markers, query/hash stripped from paperUrl.
  assert.equal(createdInput.title, `Review by Anonymous (${j.anonTag}): Test Paper (v1.0)`);
  assert.ok(!createdInput.body.includes('123456'));
  assert.ok(!createdInput.body.includes('"forged"'));
  assert.ok(!createdInput.body.includes('quarto-reviewer:comments'));
  assert.ok(!createdInput.body.includes('?secret=1'));
  const m = /<!-- quarto-opr (\{.*?\}) -->/.exec(createdInput.body);
  assert.ok(m);
  const parsedMeta = JSON.parse(m[1]);
  assert.equal(parsedMeta.anonymous, true);
  assert.ok(/^[a-f0-9]{64}$/.test(parsedMeta.anonId));
  assert.equal(parsedMeta.anonId.slice(0, 8), j.anonTag);
});

test('cross-device edit: new anon_pass finds existing review via /mine and updates it with change note', async () => {
  // First device creates pass; second device gets a fresh pass for the SAME GitHub userId.
  const pass1 = (await issueAnonPass(signinEnv, { repo: 'o/r', repoId: 42, userId: 7777 })).anon_pass;
  const pass2 = (await issueAnonPass(signinEnv, { repo: 'o/r', repoId: 42, userId: 7777 })).anon_pass;

  let storedDiscussion: any = null;
  let commentBodies: string[] = [];

  mockWithBody((u, init) => {
    if (u.includes('.github/peer-review.json')) return Response.json({ origins: ['https://paper.example.org'] });
    if (u === 'https://api.github.com/repos/o/r/installation') return Response.json({ id: 7 });
    if (u === 'https://api.github.com/app/installations/7/access_tokens') {
      return Response.json({ token: 'it_tok', expires_at: new Date(Date.now() + 3600_000).toISOString() });
    }
    if (u === 'https://api.github.com/app') return Response.json({ slug: 'opr-coordinator' });
    if (u === 'https://api.github.com/graphql') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      if (body.query.includes('discussionCategories')) {
        return Response.json({
          data: {
            repository: {
              id: 'R_1', databaseId: 42, isPrivate: false, visibility: 'PUBLIC', hasDiscussionsEnabled: true,
              discussionCategories: { nodes: [{ id: 'C1', name: 'General', slug: 'general' }] },
            },
          },
        });
      }
      if (body.query.includes('discussions(first:100')) {
        return Response.json({ data: { repository: { discussions: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: storedDiscussion ? [storedDiscussion] : [] } } } });
      }
      if (body.query.includes('createDiscussion')) {
        storedDiscussion = {
          id: 'D_50', number: 50, url: 'https://github.com/o/r/discussions/50',
          createdAt: '2026-02-01T00:00:00Z', updatedAt: '2026-02-01T00:00:00Z',
          closed: false, locked: false,
          body: body.variables.input.body,
          category: { id: 'C1' },
          repository: { databaseId: 42, isPrivate: false, visibility: 'PUBLIC' },
          author: { __typename: 'Bot', id: 'BOT_1', login: 'opr-coordinator' },
        };
        return Response.json({ data: { createDiscussion: { discussion: storedDiscussion } } });
      }
      if (body.query.includes('updateDiscussion')) {
        storedDiscussion.body = body.variables.input.body;
        storedDiscussion.updatedAt = '2026-02-02T00:00:00Z';
        return Response.json({ data: { updateDiscussion: { discussion: storedDiscussion } } });
      }
      if (body.query.includes('addDiscussionComment')) {
        commentBodies.push(body.variables.input.body);
        return Response.json({ data: { addDiscussionComment: { comment: { id: 'CM_1' } } } });
      }
    }
    return new Response('not found', { status: 404 });
  });

  // Device 1: create review
  const r1 = await worker.fetch(new Request(W + '/reviews/anonymous', {
    method: 'POST',
    headers: { Origin: 'https://paper.example.org', Authorization: `Bearer ${pass1}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo: 'o/r', category: 'General', file: 'paper.qmd', paperTitle: 'Paper', recommendation: 'major', coi: false, summary: VALID_SUMMARY }),
  }), serviceEnv);
  assert.equal(r1.status, 201);
  const j1: any = await r1.json();

  // Device 2: /mine finds the exact same Discussion (stateless)
  const mine = await worker.fetch(new Request(W + '/reviews/anonymous/mine?repo=o/r&file=paper.qmd&category=General', {
    headers: { Origin: 'https://paper.example.org', Authorization: `Bearer ${pass2}` },
  }), serviceEnv);
  assert.equal(mine.status, 200);
  const mj: any = await mine.json();
  assert.equal(mj.discussion.id, 'D_50');
  assert.equal(mj.anonTag, j1.anonTag);

  // Stale expectedUpdatedAt returns 409
  const stale = await worker.fetch(new Request(W + '/reviews/anonymous', {
    method: 'POST',
    headers: { Origin: 'https://paper.example.org', Authorization: `Bearer ${pass2}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repo: 'o/r', category: 'General', file: 'paper.qmd', paperTitle: 'Paper',
      recommendation: 'accept', coi: false, summary: VALID_SUMMARY + ' Revised after rebuttal.',
      expectedUpdatedAt: '2025-01-01T00:00:00Z',
    }),
  }), serviceEnv);
  assert.equal(stale.status, 409);

  // Device 2: valid update succeeds and posts change note
  const r2 = await worker.fetch(new Request(W + '/reviews/anonymous', {
    method: 'POST',
    headers: { Origin: 'https://paper.example.org', Authorization: `Bearer ${pass2}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repo: 'o/r', category: 'General', file: 'paper.qmd', paperTitle: 'Paper',
      recommendation: 'accept', coi: false, summary: VALID_SUMMARY + ' Revised after rebuttal.',
      expectedUpdatedAt: '2026-02-01T00:00:00Z',
    }),
  }), serviceEnv);
  assert.equal(r2.status, 200);
  const j2: any = await r2.json();
  assert.equal(j2.updated, true);
  assert.equal(j2.changeNotePosted, true);
  assert.equal(j2.anonTag, j1.anonTag);
  assert.equal(commentBodies.length, 1);
  assert.ok(commentBodies[0].includes('Major revision -> Accept'));
});

test('GET /reviews: preserves multiple anonymous reviews separately, ignores spoofed human anon claims, and paginates', async () => {
  const anonA = 'a1b2c3d4' + '0'.repeat(56);
  const anonB = 'e5f60718' + '1'.repeat(56);
  const page1Nodes = [
    {
      number: 10, url: 'https://github.com/o/r/discussions/10', createdAt: '2026-02-02T00:00:00Z', updatedAt: '2026-02-02T00:00:00Z',
      body: meta('paper.qmd', 'accept', { anonymous: true, anonId: anonA }),
      comments: { totalCount: 1 },
      author: { __typename: 'Bot', id: 'BOT_1', login: 'opr-coordinator', avatarUrl: 'https://a/bot' },
    },
    {
      // Spoofed by a human user claiming anonymous: true
      number: 9, url: 'https://github.com/o/r/discussions/9', createdAt: '2026-02-01T00:00:00Z', updatedAt: '2026-02-01T00:00:00Z',
      body: meta('paper.qmd', 'reject', { anonymous: true, anonId: anonA }),
      comments: { totalCount: 0 },
      author: { __typename: 'User', login: 'spoof-user', avatarUrl: 'https://a/spoof' },
    },
  ];
  const page2Nodes = [
    {
      number: 8, url: 'https://github.com/o/r/discussions/8', createdAt: '2026-01-31T00:00:00Z', updatedAt: '2026-01-31T00:00:00Z',
      body: meta('paper.qmd', 'minor', { anonymous: true, anonId: anonB }),
      comments: { totalCount: 0 },
      author: { __typename: 'Bot', id: 'BOT_1', login: 'opr-coordinator', avatarUrl: 'https://a/bot' },
    },
    node(7, 'alice', meta('paper.qmd', 'major')),
  ];

  mockWithBody((u, init) => {
    if (u === 'https://api.github.com/repos/o/r/installation') return Response.json({ id: 7 });
    if (u === 'https://api.github.com/app/installations/7/access_tokens') return Response.json({ token: 'it', expires_at: new Date(Date.now() + 3600_000).toISOString() });
    if (u === 'https://api.github.com/app') return Response.json({ slug: 'opr-coordinator' });
    if (u === 'https://api.github.com/graphql') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      if (body.query.includes('discussionCategories')) {
        return Response.json({ data: { repository: { id: 'R_1', databaseId: 42, isPrivate: false, visibility: 'PUBLIC', discussionCategories: { nodes: [{ id: 'C1', name: 'General', slug: 'general' }] } } } });
      }
      if (!body.variables.after) {
        return Response.json({ data: { repository: { discussions: { pageInfo: { hasNextPage: true, endCursor: 'CUR_1' }, nodes: page1Nodes } } } });
      }
      return Response.json({ data: { repository: { discussions: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: page2Nodes } } } });
    }
    return new Response('not found', { status: 404 });
  });

  const r = await worker.fetch(new Request(W + '/reviews?repo=o/r&file=paper.qmd&category=General'), serviceEnv);
  assert.equal(r.status, 200);
  const j: any = await r.json();
  assert.equal(j.count, 3);
  assert.deepEqual(
    j.reviewers.map((x: any) => [x.login, x.anonymous, x.avatar, x.recommendation]),
    [
      ['Anonymous (a1b2c3d4)', true, '', 'accept'],
      ['Anonymous (e5f60718)', true, '', 'minor'],
      ['alice', false, 'https://a/alice', 'major'],
    ],
  );
});

test('POST /reviews/anonymous: respects peer-review.json anonymous=false and fails closed on malformed JSON', async () => {
  const { anon_pass } = await issueAnonPass(signinEnv, { repo: 'o/r', repoId: 42, userId: 101 });

  mockWithBody((u) => {
    if (u.includes('.github/peer-review.json')) return Response.json({ origins: ['https://paper.example.org'], anonymous: false });
    return new Response('not found', { status: 404 });
  });
  const disabled = await worker.fetch(new Request(W + '/reviews/anonymous', {
    method: 'POST',
    headers: { Origin: 'https://paper.example.org', Authorization: `Bearer ${anon_pass}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo: 'o/r', category: 'General', file: 'paper.qmd', recommendation: 'accept', coi: false, summary: VALID_SUMMARY }),
  }), serviceEnv);
  assert.equal(disabled.status, 403);
  assert.equal(((await disabled.json()) as any).error, 'anonymous_not_allowed');

  // Malformed peer-review.json fails closed (does not fall back to YAML).
  mockWithBody((u) => {
    if (u.includes('.github/peer-review.json')) return new Response('{bad json', { status: 200 });
    if (u.includes('.github/quarto-opr.yml')) return new Response('origins:\n  - https://other.example\n');
    return new Response('not found', { status: 404 });
  });
  const malformed = await worker.fetch(new Request(W + '/reviews/anonymous', {
    method: 'POST',
    headers: { Origin: 'https://other.example', Authorization: `Bearer ${anon_pass}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo: 'o/r', category: 'General', file: 'paper.qmd', recommendation: 'accept', coi: false, summary: VALID_SUMMARY }),
  }), serviceEnv);
  assert.equal(malformed.status, 403);
});

test('POST /reviews/anonymous: always rejects raw GitHub tokens (only accepts Ed25519 anon_pass)', async () => {
  mockWithBody((u, init) => {
    if (u.includes('.github/peer-review.json')) return Response.json({ origins: ['https://paper.example.org'] });
    if (u === 'https://api.github.com/repos/o/r/installation') return Response.json({ id: 7 });
    if (u === 'https://api.github.com/app/installations/7/access_tokens') return Response.json({ token: 'it_w', expires_at: new Date(Date.now() + 3600_000).toISOString() });
    if (u === 'https://api.github.com/graphql') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      if (body.query.includes('discussionCategories')) {
        return Response.json({ data: { repository: { id: 'R_1', databaseId: 42, isPrivate: false, visibility: 'PUBLIC', hasDiscussionsEnabled: true, discussionCategories: { nodes: [{ id: 'C1', name: 'General', slug: 'general' }] } } } });
      }
    }
    return new Response('not found', { status: 404 });
  });

  const r = await worker.fetch(new Request(W + '/reviews/anonymous', {
    method: 'POST',
    headers: { Origin: 'https://paper.example.org', Authorization: 'Bearer ghu_raw_github_token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo: 'o/r', category: 'General', file: 'paper.qmd', recommendation: 'accept', coi: false, summary: VALID_SUMMARY }),
  }), serviceEnv);
  assert.equal(r.status, 401);
  assert.equal(((await r.json()) as any).error, 'invalid_pass');
  assert.ok(!calls.includes('https://api.github.com/user'));
});
