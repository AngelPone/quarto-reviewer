# quarto-reviewer

A Quarto extension for open peer review of academic papers. Readers sign in
with GitHub and write a review on the paper's page; each review is posted as a
**GitHub Discussion** in the paper's repository, where authors and other
readers can reply.

Status: in development. Licence: MIT.

## Install

```sh
quarto add mitchelloharawild/quarto-reviewer
```

```yaml
# _quarto.yml (or a document's front matter)
filters:
  - reviewer

reviewer:
  repo: owner/name          # repository holding the review discussions
  category: General         # discussion category (default "General"; see Configure)
  # version: "1.2"          # paper version (default: document `version:`)
  # open: false             # stop taking reviews
  # guide: https://…        # "how to review" link
  # repo-id: 123456789      # numeric repo id (default: looked up at render time)
  # service: https://…      # review index worker (see worker/)
  # signin: https://…       # sign-in worker (default: the shared one)
  # client-id: Iv23…        # its GitHub App's client ID
```

The repository's numeric id is looked up from the GitHub API on each render.
Set `repo-id:` (the `id` from `https://api.github.com/repos/OWNER/NAME`) to
render offline or to avoid GitHub's unauthenticated rate limit.

`reviewer: false` in a document's front matter turns it off for that page.

## Repository setup

1. Make the repository public and enable **Discussions**. Reviews go in the
   **General** category unless `category:` names another. A custom category
   (create it under the Discussions tab; GitHub's API can't) must let everyone
   start discussions, so not an *Announcements*-type one. The
   [configurator](docs/configure.html) lists the repository's categories and
   writes the `_quarto.yml` snippet, including `repo-id:`.
2. Install the **OPR coordinator** GitHub App on the repository.
3. List the site's origin so the sign-in worker will return sign-ins to it,
   in `.github/peer-review.json` on the default branch:

   ```json
   { "origins": ["https://owner.github.io"] }
   ```

   Scheme and host (and port) only, no path. `https:` only, except
   `http://localhost:PORT` and `http://127.0.0.1:PORT` for previews; the port
   must match exactly, so preview with a fixed port
   (`quarto preview --port 4200`) and list that. Changes take up to 5 minutes
   to be seen.
4. Optional: copy [`templates/reviewer-labels.yml`](templates/reviewer-labels.yml)
   to `.github/workflows/` to label each review with its recommendation.

## What a review contains

A recommendation (accept, minor or major revision, reject), a competing-interests
declaration, and free-form Markdown. The paper's version, render commit and
date are added automatically. Drafts are saved in the browser until submitted.

## Sign-in

GitHub sign-in needs a small server-side step: exchanging the OAuth code
uses the App's client secret. By default the extension uses a shared,
stateless sign-in worker (`signin:`). It only returns sign-ins to origins the
repository lists in `.github/peer-review.json`, and the token it hands out is
limited to that one repository. Tokens last 8 hours; after that the reader
signs in again (usually without a prompt), and their draft is kept.
Everything else runs in the reader's browser against the GitHub API.

## Review index worker

The banner's "Reviewed by …" list comes from `GET /reviews` on `service:`,
served by [`worker/`](worker/) with the GitHub App's private key. See
[`worker/README.md`](worker/README.md) to run your own. Its `/auth/*` routes
are no longer used by the extension.

## Development

```sh
cd example && quarto render     # example/_extensions links to ../_extensions
cd worker && npm install && npm test && npm run dev
```
