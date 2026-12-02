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
  category: Reviews         # discussion category (default "Reviews")
  # version: "1.2"          # paper version (default: document `version:`)
  # open: false             # stop taking reviews
  # guide: https://…        # "how to review" link
  # service: https://…      # your own token worker
```

`reviewer: false` in a document's front matter turns it off for that page.

## Repository setup

1. Make the repository public and enable **Discussions**, with a category
   named as in `category:` (an *Announcement*-type category won't work,
   because only maintainers can post there).
2. Install the **quarto-reviewer** GitHub App on the repository.
3. List the site's origin so the token worker will return sign-ins to it:

   ```yaml
   # .github/quarto-reviewer.yml
   origins:
     - https://owner.github.io
   ```
4. Optional: copy [`templates/reviewer-labels.yml`](templates/reviewer-labels.yml)
   to `.github/workflows/` to label each review with its recommendation.

## What a review contains

A recommendation (accept, minor or major revision, reject), a competing-interests
declaration, and free-form Markdown. The paper's version, render commit and
date are added automatically. Drafts are saved in the browser until submitted.

## Token worker

GitHub sign-in needs a small server-side step: exchanging the OAuth code
uses the App's client secret. [`worker/`](worker/) is a stateless Cloudflare
Worker that does only that; everything else runs in the reader's browser
against the GitHub API. See [`worker/README.md`](worker/README.md) to run your own.

## Development

```sh
cd example && quarto render     # example/_extensions links to ../_extensions
cd worker && npm install && npm test && npm run dev
```
