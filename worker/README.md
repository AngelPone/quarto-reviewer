# quarto-opr worker

> **Sign-in has moved.** The extension signs readers in through the shared
> sign-in worker (`signin:`, see the main README) and calls `GET /reviews`,
> `GET /categories`, `POST /reviews/anonymous`, and `GET /reviews/anonymous/mine`
> here. Because paper repos install the **OPR coordinator** app, `GITHUB_APP_ID`
> and `GITHUB_APP_PRIVATE_KEY` must be that app's.

A Cloudflare Worker that serves:
- Public cached review indices (`GET /reviews`) and repository category discovery (`GET /categories`)
- **Anonymous peer review creation & editing** (`POST /reviews/anonymous`, `GET /reviews/anonymous/mine`) using the GitHub App installation token so GitHub attributes the Discussion to the App bot rather than the reviewer's account, with a **one-way, non-decryptable pseudonymous reviewer ID**.
- Optional sign-in-side `anon_pass` issuance (`POST /anon/pass`) when deployed as a trusted `signin:` worker.

| Route | |
|---|---|
| `GET /reviews?repo&file&category` | public review index `{count, reviewers:[…]}` for the banner & View sidebar (CORS `*`, cached 5 min, paginated) |
| `POST /reviews/anonymous` | create or update an anonymous review Discussion via the App installation token (`Authorization: Bearer <anon_pass>`, `Cache-Control: private, no-store`) |
| `GET /reviews/anonymous/mine?repo&file&category` | look up the caller's own existing anonymous review for cross-device editing (`Authorization: Bearer <anon_pass>`, `Cache-Control: private, no-store`) |
| `POST /anon/pass` | *(trusted `signin:` deployment only)* exchange a GitHub user token for a short-lived Ed25519-signed `anon_pass` JWT (`{anon_pass, expires}`) |
| `GET /categories?repo` | public numeric `repoId` and discussion categories for the configurator |
| `GET /healthz` | `ok` |
| `GET /auth/login`, `/auth/callback`, `POST /auth/refresh` | legacy OAuth routes |

## Anonymous review trust model

**`service:` never receives the reviewer's GitHub token, numeric user ID, or login**:

1. **Trusted `signin:`** verifies the reviewer's GitHub login, computes a non-decryptable per-repo subject `sub = HMAC-SHA256(SIGNIN_ANON_KEY, ["quarto-opr:signin:v1", repoId, userId])`, and signs an Ed25519 `anon_pass` JWT (`{ iss, aud, scope, sub, repo, repoId, iat, exp }`).
2. **Untrusted `service:`** verifies the Ed25519 signature with `ANON_ISSUER_PUBLIC_KEY`, derives a second-layer per-paper non-decryptable ID `anonId = HMAC-SHA256(ANON_KEY, ["quarto-opr:anon:v1", repoId, file, sub])`, and creates/updates the Discussion using a single-repo Discussions-write installation token.
3. **Cross-device editing (100% stateless):** Signing in again on any device produces the same `sub` → same `anonId` → automatically loads and edits the reviewer's own Discussion without any database or KV storage.

## Create the GitHub App

GitHub → Settings → Developer settings → GitHub Apps → New:

- **Callback URL**: `https://<your-signin-worker>/callback`
- **Expire user authorization tokens**: on
- **Webhook**: off
- **Repository permissions**: Discussions: Read and write; Metadata: Read-only. Nothing else.
- Make it installable by any account if other people host papers.

Note the **App ID**, generate a client secret and a **private key** (`.pem`), then install the App on each paper repository.

## Deploy

```sh
cd worker
npm install

# Generate an Ed25519 keypair for split-trust anon_pass signing:
openssl genpkey -algorithm ED25519 -out anon-issuer-private.pem
openssl pkey -in anon-issuer-private.pem -pubout -out anon-issuer-public.pem

# On the `service:` worker:
npx wrangler secret put GITHUB_CLIENT_ID
npx wrangler secret put GITHUB_CLIENT_SECRET
openssl rand -base64 32 | npx wrangler secret put STATE_KEY
npx wrangler secret put GITHUB_APP_ID
# GitHub's key is PKCS#1; Web Crypto needs PKCS#8:
openssl pkcs8 -topk8 -nocrypt -in app.private-key.pem | npx wrangler secret put GITHUB_APP_PRIVATE_KEY
openssl rand -base64 32 | npx wrangler secret put ANON_KEY
npx wrangler secret put ANON_ISSUER_PUBLIC_KEY < anon-issuer-public.pem

# On the trusted `signin:` worker (never set these on an untrusted `service:`):
openssl rand -base64 32 | npx wrangler secret put SIGNIN_ANON_KEY
npx wrangler secret put ANON_ISSUER_PRIVATE_KEY < anon-issuer-private.pem

npm run deploy
```

`ALLOWED_ORIGINS` (comma-separated, in `wrangler.toml` `[vars]`) lists origins
allowed for every repo. `http://localhost:*` and `http://127.0.0.1:*` are always allowed.

## Per-repo configuration

Each paper repo (public) lists the sites that may sign readers in and post anonymous reviews in `.github/peer-review.json` on its default branch:

```json
{
  "origins": ["https://paper.example.org", "https://me.github.io"],
  "anonymous": true
}
```

Set `"anonymous": false` to disable anonymous reviews for a repository. (Legacy `.github/quarto-opr.yml` is used as a fallback only when `.github/peer-review.json` returns 404.) The worker caches the config for 5 minutes.

## Develop

`npm run dev` (wrangler), `npm test` (Node 24+, no dependencies needed), `npm run typecheck`.
