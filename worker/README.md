# quarto-reviewer token worker

> **Sign-in has moved.** The extension now signs readers in through the shared
> sign-in worker (`signin:`, see the main README) and only calls `GET /reviews`
> here. The `/auth/*` routes below are no longer used. Because paper repos now
> install the **OPR coordinator** app, `GITHUB_APP_ID` and
> `GITHUB_APP_PRIVATE_KEY` must be that app's for `/reviews` to work.

A stateless Cloudflare Worker that does only what needs the GitHub App client
secret: the OAuth code→token exchange and token refresh. Everything else runs in
the reader's browser against `api.github.com`. Nothing is stored.

| Route | |
|---|---|
| `GET /auth/login?repo&return` | checks the return origin, redirects to GitHub |
| `GET /auth/callback` | exchanges the code, returns to the page with `#rv-token=…&rv-refresh=…&rv-expires=…&rv-login=…` (or `#rv-error=denied`) |
| `POST /auth/refresh` | `{repo, refresh_token}` → `{access_token, refresh_token, expires}` (CORS for allowed origins) |
| `GET /reviews?repo&file&category` | public review index `{count, reviewers:[…]}` for the banner (CORS `*`, cached 5 min) |
| `GET /healthz` | `ok` |

## Create the GitHub App

GitHub → Settings → Developer settings → GitHub Apps → New:

- **Callback URL**: `https://<your-worker>/auth/callback`
- **Expire user authorization tokens**: on (gives refresh tokens)
- **Webhook**: off
- **Repository permissions**: Discussions: Read and write; Metadata: Read-only. Nothing else. (Discussions read & write is enough for `/reviews`; no extra permission.)
- Make it installable by any account if other people host papers.

Note the **App ID**, generate a client secret and a **private key** (`.pem`), then install the App on each paper repository.

## Deploy

```sh
cd worker
npm install
npx wrangler secret put GITHUB_CLIENT_ID
npx wrangler secret put GITHUB_CLIENT_SECRET
openssl rand -base64 32 | npx wrangler secret put STATE_KEY
npx wrangler secret put GITHUB_APP_ID
# GitHub's key is PKCS#1; Web Crypto needs PKCS#8:
openssl pkcs8 -topk8 -nocrypt -in app.private-key.pem | npx wrangler secret put GITHUB_APP_PRIVATE_KEY
npm run deploy
```

`ALLOWED_ORIGINS` (comma-separated, in `wrangler.toml` `[vars]`) lists origins
allowed for every repo. `http://localhost:*` and `http://127.0.0.1:*` are always allowed.

## Per-repo origins

Each paper repo (public) lists the sites that may sign readers in, in
`.github/quarto-reviewer.yml` on its default branch:

```yaml
origins:
  - https://paper.example.org
  - https://me.github.io
```

The worker reads it from `raw.githubusercontent.com` and caches it for 5 minutes.

## Develop

`npm run dev` (wrangler), `npm test` (Node 24, no dependencies needed), `npm run typecheck`.
