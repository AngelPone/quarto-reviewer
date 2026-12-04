// quarto-opr: banner review count and three-mode side-by-side review UI:
// - Hidden mode: clean paper with floating toggle & banner actions
// - View reviews mode: all reviewers' reviews & per-passage comment threads side by side
// - Write review mode: structured per-paragraph comment cards, summary, preview & GitHub submission
(function () {
  "use strict";

  // Every reader-facing string; `opr: strings:` in the page config overrides any of them.
  var STRINGS = {
    stateReviewed: "Reviewed",
    reviewedBy: "Reviewed by {names}",
    and: "and",
    andOthers: "{n} other||{n} others",
    exitReview: "Exit review",
    readReviews: "Read reviews",
    hideReviews: "Hide reviews",
    reviewThanks: "Thanks for reviewing, {login}",
    reviewHow: "Click any paragraph to add a comment card in the sidebar. Your review is posted as a GitHub Discussion in {repo}.",
    reviewGuide: "How to review",
    reviewingAs: "Reviewing as {login}",
    signOut: "Sign out",
    panelTitle: "Reviews",
    modeView: "Reviews",
    modeWrite: "Write",
    resize: "Resize the review sidebar",
    hideSidebar: "Hide review sidebar",
    showSidebar: "Review",
    showReviews: "Reviews",
    showSidebarLabel: "Open review sidebar",
    viewTabAll: "All reviews",
    viewTabPassages: "By passage",
    viewFilterAll: "All",
    viewLoading: "Loading reviews…",
    viewEmptyTitle: "No reviews yet",
    viewEmptyBody: "Submitted peer reviews for this paper will appear here side by side with the text.",
    viewEmptyAction: "Write the first review",
    viewPassagesEmptyTitle: "No passage comments yet",
    viewPassagesEmptyBody: "Submitted reviews have not attached comments to specific paragraphs yet.",
    viewPassagesEmptyAction: "Show all reviews",
    viewNoBody: "Full review text is hosted on GitHub.",
    viewReadOnGitHub: "Read on GitHub",
    viewDiscussion: "Discussion #{n}",
    viewReplies: "{n} reply||{n} replies",
    viewSummaryCount: "{n} review||{n} reviews",
    viewWriteCta: "Write your review",
    viewContinueCta: "Continue your draft",
    viewPassageTitle: "View {n} review comment on “{label}”||View {n} review comments on “{label}”",
    viewPassageHelp: "Press Enter to open the review comments for this passage in the sidebar.",
    scopeInView: "This section",
    scopeAll: "All",
    scopeShowing: "{section} · {visible} of {total}",
    scopeShowingAll: "All sections · {total}",
    cueAbove: "↑ {n} in earlier sections",
    cueBelow: "↓ {n} in later sections",
    inViewEmptyTitle: "No comments in “{section}”",
    inViewEmptyBody: "Scroll to another section or switch to All to see every comment.",
    inViewShowAll: "Show all comments",
    sectionFallback: "Document",
    tabComments: "Comments",
    tabSummary: "Summary",
    tabPreview: "Preview",
    statusNew: "New review",
    statusDraft: "Draft",
    statusDraftSignedOut: "Draft (sign in to submit)",
    statusSearching: "Looking for your earlier review…",
    statusSubmitted: "Submitted as #{n}",
    statusUnsaved: "Unsaved changes to #{n}",
    statusSignedOut: "Not signed in",
    commentsEmptyTitle: "No passage comments yet",
    commentsEmptyBody: "Click any paragraph, heading, table, or figure in the paper to start a comment card here.",
    commentsEmptyAction: "Write an overall summary instead",
    commentPlaceholder: "Add your comment on this passage…",
    commentJump: "Scroll to “{label}” in the paper",
    commentRemove: "Remove comment on “{label}”",
    commentRemoved: "Removed comment on {label}.",
    commentUndo: "Undo",
    commentCount: "{n} comment||{n} comments",
    commentBadge: "Has review comment",
    recommendation: "Recommendation",
    recChoose: "Choose a recommendation…",
    rec_accept: "Accept",
    rec_minor: "Minor revision",
    rec_major: "Major revision",
    rec_reject: "Reject",
    coiCheck: "I have competing interests to declare",
    coiLabel: "Competing interests",
    coiHint: "Describe any financial, professional or personal relationship relevant to this paper.",
    reviewLabel: "Overall summary",
    write: "Write",
    preview: "Preview",
    reviewHint: "General assessment, strengths, and weaknesses. Markdown is supported.",
    placeholder: "Summarise the paper's contribution, then its strengths, weaknesses and overall assessment.",
    count: "{n} character||{n} characters",
    minHint: "{min} min",
    refTitle: "Comment on “{label}”",
    refHelp: "Press Enter to add or edit a comment for this part of the paper.",
    refDone: "Opened comment card for {label}.",
    previewEmpty: "Nothing to preview yet. Add passage comments or an overall summary.",
    previewLoading: "Loading preview…",
    previewFailed: "GitHub preview could not be loaded; showing local preview.",
    previewLocalNote: "Local preview. Sign in to preview with GitHub Markdown rendering.",
    previewNoRec: "Not selected",
    previewNoCoi: "None declared",
    errRec: "Choose a recommendation.",
    errCoi: "Describe your competing interests, or untick the box.",
    errShort: "Your review is too short: write at least {min} characters across your summary and comments ({n} so far).",
    submit: "Submit review",
    update: "Update review #{n}",
    submitting: "Posting…",
    submitNote: "Posted publicly under your GitHub account in {repo}. Draft saved in this browser.",
    discard: "Discard draft",
    discardConfirm: "Discard your draft review and all comment cards? This cannot be undone.",
    discardChanges: "Discard changes",
    discardChangesConfirm: "Discard your unsaved changes and go back to review #{n}?",
    submitted: "Review posted",
    editReview: "Edit",
    viewOnGitHub: "View on GitHub",
    done: "Done",
    signIn: "Sign in with GitHub",
    signInSubmit: "Sign in with GitHub to submit",
    signInWhy: "Reviews are posted as GitHub Discussions under your account. Your draft is kept.",
    signInDenied: "Sign-in was cancelled.",
    signInFailed: "Sign-in failed ({error}).",
    signInRetry: "Sign-in did not complete. Please try again.",
    signInScope: "Sign-in could not be limited to {repo}. The opr app may not be installed there; ask the authors to check.",
    signInOrigin: "This site ({origin}) is not listed in .github/peer-review.json in {repo}. Ask the authors to add it.",
    signInAgain: "Your GitHub sign-in has expired. Sign in again to continue; your draft is kept.",
    noService: "Sign-in is not configured for this site.",
    noStorage: "This browser is not saving your draft. Keep this tab open until you post.",
    kept: "Your draft is kept.",
    errNetwork: "Could not reach GitHub. Check your connection and try again.",
    errNoAccess: "The opr app is not installed on {repo}, or your account cannot post there. Ask the authors to check the app installation.",
    errNoRepo: "The repository {repo} was not found.",
    errDisabled: "Discussions are turned off in {repo}. Ask the authors to turn them on.",
    errNoCategory: "{repo} has no “{category}” discussion category (available: {available}).",
    errNone: "none",
    errGone: "Your earlier review #{n} was not found on GitHub. Submit again to post a new one.",
    errFailed: "Your review could not be posted: {message}",
  };

  var RECS = ["accept", "minor", "major", "reject"];
  // The Discussion body is a fixed format for tooling, so it is not translated.
  var REC_BODY = { accept: "Accept", minor: "Minor revision", major: "Major revision", reject: "Reject" };
  var REVIEW_MARKER = "<!-- quarto-opr:review -->";
  var COMMENTS_MARKER = "<!-- quarto-opr:comments -->";
  var MIN_LENGTH = 100;
  var QUOTE_LENGTH = 200;
  var EXPIRY_MARGIN = 60 * 1000; // treat a token as expired a minute early
  var SHEET = "(max-width: 991.98px)";
  var GH_API = "https://api.github.com";
  var KEY = "quarto-opr:";

  var config = null;
  var S = STRINGS;
  var mem = {};

  function load(k, dflt) {
    if (k in mem) return mem[k];
    try {
      var v = window.localStorage.getItem(KEY + k);
      return v === null ? dflt : JSON.parse(v);
    } catch (e) {
      return dflt;
    }
  }

  function save(k, v) {
    try {
      if (v === null) window.localStorage.removeItem(KEY + k);
      else window.localStorage.setItem(KEY + k, JSON.stringify(v));
      delete mem[k];
      return true;
    } catch (e) {
      if (v === null) delete mem[k];
      else mem[k] = v;
      return false;
    }
  }

  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "class") e.className = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) {
      if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return e;
  }

  function fill(s, vars) {
    var forms = String(s).split("||");
    if (forms.length === 2 && typeof vars.n === "number") {
      var one = false;
      try { one = new Intl.PluralRules(document.documentElement.lang || "en").select(vars.n) === "one"; } catch (e) { one = vars.n === 1; }
      s = one ? forms[0] : forms[1];
    }
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return k in vars ? vars[k] : m; });
  }

  var ICON_GITHUB = '<svg width="17" height="17" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';
  var ICON_SIDEBAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/></svg>';
  var ICON_HIDE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m13 17 5-5-5-5"/><path d="m6 17 5-5-5-5"/></svg>';
  var ICON_HIDE_DOWN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 6 5 5 5-5"/><path d="m7 13 5 5 5-5"/></svg>';
  var ICON_TRASH = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
  var ICON_COMMENT = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var ICON_DOC = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/><path d="m9 15 2 2 4-4"/></svg>';
  var ICON_EXTERNAL = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';
  var ICON_SUBMITTED = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path class="rv-submitted-seal" d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path class="rv-submitted-check" d="m8.8 12.2 2.2 2.2 4.4-4.6"/></svg>';
  var ICON_EDIT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';

  function icon(svg) {
    var s = document.createElement("span");
    s.className = "rv-icon";
    s.innerHTML = svg;
    return s;
  }

  // ---- Mode State ("hidden" | "view" | "write") -------------------------------
  var mode = "hidden";
  var lastOpenMode = null;

  function canWrite() { return config && config.open !== false; }
  function isWrite() { return mode === "write"; }
  function isView() { return mode === "view"; }
  function isSidebarOpen() { return mode === "view" || mode === "write"; }
  function repoName() { return config.repo; }
  function category() { return config.category || "General"; }
  function paper() { return config.paper || {}; }
  function paperTitle() {
    return String(paper().title || document.title || "").replace(/\s+/g, " ").trim();
  }
  function paperUrl() { return window.location.href.split(/[?#]/)[0]; }
  function service(route) { return config.service.replace(/\/$/, "") + route; }
  function categoryUrl() {
    var slug = category().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return "https://github.com/" + repoName() + "/discussions/categories/" + slug;
  }
  function reducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function initialMode(freshAuth) {
    var q = new URLSearchParams(window.location.search).get("review");
    if (q === "1" || q === "write") return canWrite() ? "write" : "view";
    if (q === "view") return "view";
    if (q === "0" || q === "hidden") return "hidden";
    if (freshAuth && canWrite()) return "write";
    var saved = load("mode", null);
    if (saved === "write") return canWrite() ? "write" : "view";
    if (saved === "view") return "view";
    if (load("review", false) === true) return canWrite() ? "write" : "view";
    return "hidden";
  }

  function setMode(nextMode, focus) {
    if (nextMode === "write" && !canWrite()) nextMode = "view";
    if (nextMode !== "hidden" && nextMode !== "view" && nextMode !== "write") nextMode = "hidden";
    if (mode === "write" && nextMode !== "write") flushDraft();
    if (nextMode === "view" || nextMode === "write") lastOpenMode = nextMode;

    mode = nextMode;
    save("mode", mode === "hidden" ? null : mode);
    save("review", mode === "write" ? true : null);

    var url = new URL(window.location.href);
    if (mode === "write") url.searchParams.set("review", "write");
    else if (mode === "view") url.searchParams.set("review", "view");
    else url.searchParams.delete("review");
    try { window.history.replaceState(null, "", url); } catch (e) { /* file:// */ }

    document.body.classList.toggle("rv-sidebar-open", isSidebarOpen());
    document.body.classList.toggle("rv-review-on", isWrite());
    document.body.classList.toggle("rv-write-locked", isWrite() && reviewLocked);
    document.body.classList.toggle("rv-view-on", isView());

    detachBlocks();
    if (isWrite()) {
      attachWriteBlocks();
    } else if (isView()) {
      attachViewBlocks();
    }

    if (isSidebarOpen()) {
      renderPanel();
      panel.hidden = false;
      if (focus) focusPanel();
    } else if (panel) {
      panel.hidden = true;
    }

    updateToggleText();
    updateBanner();
    updateEdgeToggle();
  }

  function toggleLinks() {
    document.querySelectorAll("a.rv-review-toggle").forEach(function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        setMode(isWrite() ? "hidden" : "write", true);
      });
    });
  }

  function updateToggleText() {
    var writing = isWrite();
    document.querySelectorAll("a.rv-review-toggle").forEach(function (a) {
      var label = a.querySelector(".rv-toggle-text") || a;
      if (!a.dataset.label) a.dataset.label = label.textContent;
      label.textContent = writing ? S.exitReview : a.dataset.label;
      a.setAttribute("aria-pressed", writing ? "true" : "false");
    });
    document.querySelectorAll("button.rv-banner-read").forEach(function (btn) {
      var count = reviews ? reviews.count : 0;
      btn.textContent = isView() ? S.hideReviews : S.readReviews + (count ? " (" + count + ")" : "");
      btn.setAttribute("aria-pressed", isView() ? "true" : "false");
    });
  }

  // ---- Floating Edge Toggle (Hidden Mode -> View or Write) --------------------
  var edgeToggle = null;
  var edgeToggleLabel = null;
  var edgeToggleCount = null;

  function defaultOpenMode() {
    if (lastOpenMode === "write" && canWrite()) return "write";
    if (lastOpenMode === "view") return "view";
    if (reviews && reviews.count > 0) return "view";
    return canWrite() ? "write" : "view";
  }

  function ensureEdgeToggle() {
    if (edgeToggle) return;
    edgeToggleLabel = el("span", { class: "rv-edge-toggle-text" }, [S.showSidebar]);
    edgeToggleCount = el("span", { class: "rv-edge-toggle-count", hidden: "" });
    edgeToggle = el("button", {
      type: "button",
      class: "rv-edge-toggle",
      "aria-label": S.showSidebarLabel,
      "aria-expanded": "false",
      onclick: function () { setMode(defaultOpenMode(), true); },
    }, [icon(ICON_SIDEBAR), edgeToggleLabel, edgeToggleCount]);
    document.body.appendChild(edgeToggle);
    updateEdgeToggle();
  }

  function updateEdgeToggle() {
    if (!edgeToggle) return;
    var open = isSidebarOpen();
    var reviewCount = reviews ? reviews.count : 0;
    var hasAnything = canWrite() || reviewCount > 0;
    edgeToggle.hidden = open || !hasAnything;
    edgeToggle.setAttribute("aria-expanded", open ? "true" : "false");

    var target = defaultOpenMode();
    if (target === "view") {
      setText(edgeToggleLabel, S.showReviews);
      if (reviewCount > 0) {
        setText(edgeToggleCount, String(reviewCount));
        edgeToggleCount.hidden = false;
      } else {
        edgeToggleCount.hidden = true;
      }
    } else {
      setText(edgeToggleLabel, S.showSidebar);
      var d = form ? formValues() : readDraft();
      var draftCount = nonEmptyComments(d).length;
      if (draftCount > 0) {
        setText(edgeToggleCount, String(draftCount));
        edgeToggleCount.hidden = false;
      } else {
        edgeToggleCount.hidden = true;
      }
    }
  }

  // ---- Banner -----------------------------------------------------------------
  function updateBanner() {
    var a = getAuth();
    var reviewing = isWrite() && !!a;
    document.querySelectorAll(".rv-banner").forEach(function (b) {
      var old = b.querySelector(".rv-banner-reviewing");
      if (old) old.parentNode.removeChild(old);
      var cta = b.querySelector(".rv-banner-cta");
      if (cta) cta.hidden = reviewing;
      if (!reviewing) return;
      var login = "@" + a.login;
      var how = [fill(S.reviewHow, { repo: repoName() }) + " "];
      if (config.guide) how.push(el("a", { href: config.guide }, [S.reviewGuide]));
      b.appendChild(el("div", { class: "rv-banner-cta rv-banner-reviewing" }, [
        avatar("rv-banner-me", 40),
        el("div", { class: "rv-banner-cta-text" }, [
          el("strong", {}, [fill(S.reviewThanks, { login: login })]),
          el("span", {}, how),
          el("span", { class: "rv-banner-signed" }, [
            fill(S.reviewingAs, { login: login }) + " · ",
            el("button", { type: "button", class: "rv-banner-signout", onclick: signOut }, [S.signOut]),
          ]),
        ]),
        el("a", { class: "rv-banner-button rv-banner-button-quiet", href: "?review=0", onclick: function (ev) { ev.preventDefault(); setMode("hidden"); } }, [S.exitReview]),
      ]));
    });
    updateToggleText();
  }

  function avatar(cls, size, login, url) {
    if (url) {
      return el("img", { class: cls, src: url, alt: "", width: String(size), height: String(size) });
    }
    if (!login) {
      var a = getAuth();
      login = a && a.login;
    }
    if (!login) return null;
    return el("img", { class: cls, src: "https://github.com/" + encodeURIComponent(login) + ".png?size=" + size * 2, alt: "", width: String(size), height: String(size) });
  }

  // ---- Submitted Reviews Index & Multi-User Normalization ---------------------
  var reviews = null;
  var reviewsLoading = false;
  var bodiesFetchedFromGh = false;
  var reviewsFromGitHub = false;

  // Extracts `[¶ Label](...#rv-id)` blockquotes from legacy single-editor reviews for View mode.
  function parseLegacyViewComments(raw) {
    var text = String(raw || "").replace(/\r\n/g, "\n");
    var lines = text.split("\n");
    var comments = [];
    var i = 0;
    while (i < lines.length) {
      var m = /^>\s*\[¶\s+([^\]]+)\]\([^)#]*#([^)\s]+)\)\s*$/.exec(lines[i]);
      if (!m) { i++; continue; }
      var label = m[1].replace(/\\([\[\]])/g, "$1").trim();
      var blockId = m[2].trim();
      i++;
      var qLines = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        qLines.push(lines[i].replace(/^>\s?/, "").trim());
        i++;
      }
      while (i < lines.length && !lines[i].trim()) i++;
      var bodyLines = [];
      while (i < lines.length && !/^>\s*\[¶\s+/.test(lines[i]) && !/^#{1,4}\s+/.test(lines[i])) {
        bodyLines.push(lines[i]);
        i++;
      }
      var quote = qLines.join(" ").trim();
      if (!quote) {
        var domBlock = document.getElementById(blockId);
        if (domBlock) quote = blockText(domBlock);
      }
      var cBody = bodyLines.join("\n").trim();
      if (cBody) {
        comments.push({
          id: newCommentId(),
          blockId: blockId,
          label: label,
          quote: quote,
          body: cBody,
        });
      }
    }
    return comments;
  }

  function normalizeSubmittedReview(r) {
    var hasBody = typeof r.body === "string" && r.body.trim().length > 0;
    var parsed = hasBody ? parseBody(r.body) : { meta: null, text: "", comments: [] };
    var meta = parsed.meta || {};
    var rec = RECS.indexOf(r.recommendation) !== -1
      ? r.recommendation
      : (RECS.indexOf(meta.recommendation) !== -1 ? meta.recommendation : "");
    var coi = typeof r.coi === "boolean" ? r.coi : !!meta.coi;
    var coiText = typeof r.coiText === "string" && r.coiText ? r.coiText : (meta.coiText || "");
    var version = r.version || meta.version || "";
    var comments = parsed.comments && parsed.comments.length
      ? parsed.comments
      : (hasBody ? parseLegacyViewComments(parsed.text) : []);
    return {
      login: String(r.login || ""),
      avatar: r.avatar || "",
      url: r.url || "",
      number: Number(r.number) || null,
      recommendation: rec,
      coi: coi,
      coiText: coiText,
      version: version ? String(version) : "",
      updated: r.updated || r.created || "",
      replies: Number(r.replies) || 0,
      hasBody: hasBody,
      summary: parsed.text || "",
      comments: sortCommentsByDocument(comments),
      structuredComments: !!(parsed.comments && parsed.comments.length),
    };
  }

  function setReviewsData(list, count) {
    var normalized = (Array.isArray(list) ? list : [])
      .filter(function (r) { return r && r.login; })
      .map(normalizeSubmittedReview);
    reviews = {
      count: typeof count === "number" ? Math.max(count, normalized.length) : normalized.length,
      reviewers: normalized,
    };
    showReviews();
    if (isView()) {
      detachBlocks();
      attachViewBlocks();
      renderViewPanel();
    }
    updateModeCounts();
    updateEdgeToggle();
  }

  function fetchReviews() {
    if (Array.isArray(config.reviews)) {
      setReviewsData(config.reviews, config.reviews.length);
      return;
    }
    if (!config.service || !window.fetch) {
      maybeHydrateBodiesFromGitHub();
      return;
    }
    reviewsLoading = true;
    if (isView()) renderViewPanel();
    var q = "?repo=" + encodeURIComponent(repoName()) + "&file=" + encodeURIComponent(paper().file || "")
      + "&category=" + encodeURIComponent(category());
    fetch(service("/reviews") + q)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        reviewsLoading = false;
        if (!reviewsFromGitHub) {
          setReviewsData(j.reviewers || [], Number(j.count) || 0);
        }
        maybeHydrateBodiesFromGitHub();
      })
      .catch(function (e) {
        reviewsLoading = false;
        if (window.console) console.info("quarto-opr: no review index", e);
        if (!maybeHydrateBodiesFromGitHub() && isView()) renderViewPanel();
      });
  }

  // When signed in, fetch all paper reviews directly from GitHub Discussions if the
  // worker index failed, returned 0 reviews (stale cache / unconfigured worker), or
  // omitted full review bodies.
  var QUERY_ALL_DISCUSSIONS = "query($o:String!,$n:String!){repository(owner:$o,name:$n){discussionCategories(first:50){nodes{id name slug}}}}";
  var QUERY_CAT_DISCUSSIONS = "query($o:String!,$n:String!,$c:ID!){repository(owner:$o,name:$n){discussions(first:100,categoryId:$c,orderBy:{field:UPDATED_AT,direction:DESC}){nodes{number url createdAt updatedAt body comments{totalCount} author{login avatarUrl}}}}}";

  function maybeHydrateBodiesFromGitHub() {
    if (bodiesFetchedFromGh || !signedIn()) return false;
    var empty = !reviews || !reviews.reviewers.length;
    var needsBody = !empty && reviews.reviewers.some(function (r) { return !r.hasBody; });
    if (!empty && !needsBody) return false;
    bodiesFetchedFromGh = true;
    if (empty) {
      reviewsLoading = true;
      if (isView()) renderViewPanel();
    }
    var parts = repoName().split("/");
    var want = category().toLowerCase();
    gql(QUERY_ALL_DISCUSSIONS, { o: parts[0], n: parts[1] })
      .then(function (res) {
        var nodes = (res.repository && res.repository.discussionCategories && res.repository.discussionCategories.nodes) || [];
        var cat = nodes.filter(function (c) { return c.name.toLowerCase() === want || c.slug.toLowerCase() === want; })[0];
        if (!cat) return null;
        return gql(QUERY_CAT_DISCUSSIONS, { o: parts[0], n: parts[1], c: cat.id });
      })
      .then(function (res) {
        reviewsLoading = false;
        if (!res || !res.repository || !res.repository.discussions) {
          if (isView()) renderViewPanel();
          return;
        }
        var seen = {};
        var hydrated = [];
        (res.repository.discussions.nodes || []).forEach(function (n) {
          if (!n || !n.author || !n.author.login) return;
          var parsed = parseBody(n.body);
          if (!isThisPaper(parsed.meta)) return;
          var key = n.author.login.toLowerCase();
          if (seen[key]) return;
          seen[key] = true;
          hydrated.push({
            login: n.author.login,
            avatar: n.author.avatarUrl,
            url: n.url,
            number: n.number,
            recommendation: parsed.meta.recommendation || null,
            coi: !!parsed.meta.coi,
            coiText: parsed.meta.coiText || "",
            version: parsed.meta.version || null,
            updated: n.updatedAt || n.createdAt || "",
            replies: Number(n.comments && n.comments.totalCount) || 0,
            body: n.body || "",
          });
        });
        if (hydrated.length) {
          reviewsFromGitHub = true;
          setReviewsData(hydrated, hydrated.length);
        } else if (isView()) {
          renderViewPanel();
        }
      })
      .catch(function (e) {
        reviewsLoading = false;
        if (e && e.signin) return lostAuth();
        if (isView()) renderViewPanel();
      });
    return true;
  }

  function addMyReview(disc, values) {
    var a = getAuth();
    if (!a || !a.login) return;
    var list = reviews ? reviews.reviewers.slice() : [];
    var entry = normalizeSubmittedReview({
      login: a.login,
      avatar: "https://github.com/" + encodeURIComponent(a.login) + ".png?size=64",
      url: disc.url,
      number: disc.number,
      recommendation: values ? values.rec : "",
      coi: values ? !!values.coi : false,
      coiText: values ? values.coiText : "",
      version: paper().version || "",
      updated: new Date().toISOString(),
      replies: 0,
      body: values ? discussionBody(values) : "",
    });
    var idx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].login.toLowerCase() === a.login.toLowerCase()) { idx = i; break; }
    }
    if (idx !== -1) list[idx] = entry;
    else list.unshift(entry);
    reviews = { count: list.length, reviewers: list };
    showReviews();
    if (isView()) {
      detachBlocks();
      attachViewBlocks();
      renderViewPanel();
    }
    updateModeCounts();
    updateEdgeToggle();
  }

  function showReviews() {
    if (!reviews || !reviews.count) return;
    var list = reviews.reviewers;
    var shown = list.slice(0, 3);
    var others = Math.max(0, reviews.count - shown.length);
    var names = [];
    shown.forEach(function (r, i) {
      if (i > 0) names.push(i === shown.length - 1 && !others ? " " + S.and + " " : ", ");
      names.push(r.url ? el("a", { href: r.url }, ["@" + r.login]) : "@" + r.login);
    });
    if (others) names.push(" " + S.and + " " + fill(S.andOthers, { n: others }));
    var parts = String(S.reviewedBy).split("{names}");
    var text = [parts[0]].concat(names, parts.length > 1 ? [parts[1]] : []);
    var faces = list.slice(0, 5).map(function (r) {
      return avatar("", 30, r.login, r.avatar);
    });
    if (reviews.count > faces.length) faces.push(el("span", { class: "rv-banner-more" }, ["+" + (reviews.count - faces.length)]));
    document.querySelectorAll(".rv-banner").forEach(function (b) {
      var people = b.querySelector(".rv-banner-people");
      if (people) {
        people.textContent = "";
        people.appendChild(el("span", { class: "rv-banner-avatars", "aria-hidden": "true" }, faces.map(function (f) { return f.cloneNode(true); })));
        people.appendChild(el("span", { class: "rv-banner-people-text" }, text.map(function (t) { return typeof t === "string" ? t : t.cloneNode(true); })));
        var readBtn = el("button", {
          type: "button",
          class: "rv-banner-read",
          "aria-pressed": isView() ? "true" : "false",
          onclick: function () { setMode(isView() ? "hidden" : "view", true); },
        }, [isView() ? S.hideReviews : S.readReviews + " (" + reviews.count + ")"]);
        people.appendChild(readBtn);
      }
      var pill = b.querySelector(".rv-banner-state");
      if (pill) {
        pill.setAttribute("data-state", "reviewed");
        pill.textContent = S.stateReviewed;
      }
    });
  }

  // ---- Auth -------------------------------------------------------------------
  // Sign-in goes through the shared sign-in Worker (`signin:`). GitHub sends the
  // reader to <signin>/callback, which checks that this page's origin is listed in
  // the repo's .github/peer-review.json and returns here with
  // ?pr_code=…&pr_state=…&pr_ticket=… (or ?pr_error=…&pr_state=…). The page then
  // swaps the code at <signin>/token for a token that can reach only `repo`.
  // Tokens last 8 hours and are not refreshed: the reader signs in again, which is
  // usually a silent round trip through GitHub. The draft is kept throughout.
  var signInError = null;
  var authLost = false;
  var PR_PARAMS = ["pr_code", "pr_state", "pr_ticket", "pr_error"];

  function b64u(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function fromB64u(s) {
    var bin = atob(String(s).replace(/-/g, "+").replace(/_/g, "/"));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function randomB64u(n) { return b64u(window.crypto.getRandomValues(new Uint8Array(n))); }

  // The PKCE verifier and the nonce live in this tab only, for one round trip.
  function pending(k, v) {
    try {
      if (v === undefined) return window.sessionStorage.getItem(KEY + k);
      if (v === null) window.sessionStorage.removeItem(KEY + k);
      else window.sessionStorage.setItem(KEY + k, v);
    } catch (e) { /* blocked: the return then fails with a state error */ }
    return null;
  }

  function signinUrl(route) { return config.signin.replace(/\/$/, "") + route; }
  function canSignIn() {
    return !!(config.signin && config.clientId && config.repoId && window.fetch
      && window.crypto && window.crypto.subtle && window.TextEncoder && window.URL);
  }

  // A token reaches one repository, so each repository has its own sign-in.
  function authKey() { return "auth:" + repoName().toLowerCase(); }

  function getAuth() {
    var a = load(authKey(), null);
    if (!a || typeof a !== "object" || !a.token) return null;
    if (a.expires && a.expires - Date.now() < EXPIRY_MARGIN) {
      save(authKey(), null);
      authLost = true;
      return null;
    }
    return a;
  }
  function signedIn() { return !!getAuth(); }
  function myLogin() { var a = getAuth(); return a ? a.login : ""; }

  function signInMessage(code) {
    var vars = { repo: repoName(), origin: window.location.origin, error: code };
    if (code === "denied") return S.signInDenied;
    if (code === "scope_check_failed") return fill(S.signInScope, vars);
    if (code === "origin_not_declared") return fill(S.signInOrigin, vars);
    if (code === "bad_verification_code" || code === "invalid_ticket" || code === "state") return S.signInRetry;
    return fill(S.signInFailed, vars);
  }

  // Off to GitHub; back on this page in write review mode.
  function signIn(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    if (!canSignIn()) return;
    flushDraft();
    var verifier = randomB64u(32);
    var nonce = randomB64u(16);
    pending("verifier", verifier);
    pending("nonce", nonce);
    window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)).then(function (hash) {
      var back = new URL(window.location.href);
      PR_PARAMS.forEach(function (k) { back.searchParams.delete(k); });
      back.searchParams.set("review", "1");
      var state = b64u(new TextEncoder().encode(JSON.stringify({
        repo: repoName(), repo_id: config.repoId, return_to: back.toString(), nonce: nonce,
      })));
      var u = new URL("https://github.com/login/oauth/authorize");
      u.searchParams.set("client_id", config.clientId);
      u.searchParams.set("redirect_uri", signinUrl("/callback"));
      u.searchParams.set("state", state);
      u.searchParams.set("code_challenge", b64u(new Uint8Array(hash)));
      u.searchParams.set("code_challenge_method", "S256");
      u.searchParams.set("allow_signup", "true");
      window.location.assign(u.toString());
    });
  }

  // Back from GitHub: take the pr_* parameters off the address at once, then
  // swap the code for a token. Resolves to true when the reader is now signed in;
  // otherwise signInError says why.
  function completeSignIn() {
    var url = new URL(window.location.href);
    if (!url.searchParams.has("pr_state")) return Promise.resolve(false);
    var p = {};
    PR_PARAMS.forEach(function (k) { p[k] = url.searchParams.get(k); url.searchParams.delete(k); });
    try { window.history.replaceState(null, "", url); } catch (e) { /* file:// */ }

    var nonce = pending("nonce");
    var verifier = pending("verifier");
    pending("nonce", null);
    pending("verifier", null);
    function fail(code) {
      signInError = code;
      return false;
    }

    var state = null;
    try { state = JSON.parse(new TextDecoder().decode(fromB64u(p.pr_state))); } catch (e) { /* below */ }
    if (!state || !nonce || state.nonce !== nonce) return Promise.resolve(fail("state"));
    if (p.pr_error) return Promise.resolve(fail(p.pr_error === "access_denied" ? "denied" : p.pr_error));
    if (!p.pr_code || !p.pr_ticket || !verifier || !canSignIn()
      || state.repo !== repoName() || state.repo_id !== config.repoId) {
      return Promise.resolve(fail("state"));
    }

    var t = null;
    return fetch(signinUrl("/token"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: p.pr_code, code_verifier: verifier, repo: state.repo, repo_id: state.repo_id, ticket: p.pr_ticket }),
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.access_token) throw { code: j.error || "http_" + r.status };
          t = j;
          return fetch(GH_API + "/user", {
            headers: { Authorization: "Bearer " + j.access_token, Accept: "application/vnd.github+json" },
          }).then(function (u) { return u.ok ? u.json() : {}; }, function () { return {}; });
        });
      })
      .then(function (u) {
        save(authKey(), {
          token: t.access_token,
          expires: Date.now() + (Number(t.expires_in) || 8 * 3600) * 1000,
          login: (u && u.login) || "",
        });
        authLost = false;
        return true;
      })
      .catch(function (e) { return fail(e && e.code ? e.code : "network"); });
  }

  function signOut() {
    save(authKey(), null);
    reviewLocked = false;
    setMode("hidden");
  }

  function lostAuth() {
    save(authKey(), null);
    reviewLocked = false;
    authLost = true;
    updateBanner();
    if (isSidebarOpen()) renderPanel();
  }

  function ensureToken() {
    var a = getAuth();
    return a ? Promise.resolve(a.token) : Promise.reject({ signin: true });
  }

  function github(url, body) {
    return ensureToken()
      .then(function (token) {
        return fetch(url, {
          method: "POST",
          headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }).catch(function () { throw { network: true }; });
      })
      .then(function (r) {
        if (r.status === 401) throw { signin: true };
        return r;
      });
  }

  function gql(query, variables) {
    return github(GH_API + "/graphql", { query: query, variables: variables }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (j.errors && j.errors.length) throw { errors: j.errors, status: r.status };
        if (!r.ok) throw { status: r.status, message: j.message || String(r.status) };
        return j.data || {};
      });
    });
  }

  // ---- Draft & Structured Comments --------------------------------------------
  var commentSeq = 0;
  function newCommentId() { return "c-" + Date.now().toString(36) + "-" + (++commentSeq); }

  function normalizeComments(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (c) { return c && typeof c === "object" && c.blockId; }).map(function (c) {
      return {
        id: String(c.id || newCommentId()),
        blockId: String(c.blockId),
        label: String(c.label || c.blockId),
        quote: String(c.quote || ""),
        body: String(c.body || ""),
      };
    });
  }

  function nonEmptyComments(d) {
    return normalizeComments(d && d.comments).filter(function (c) { return c.body.trim().length > 0; });
  }

  function reviewCharCount(d) {
    var total = String((d && d.text) || "").trim().length;
    nonEmptyComments(d).forEach(function (c) { total += c.body.trim().length; });
    return total;
  }

  function draftKey() { return "draft:" + repoName() + ":" + (paper().file || window.location.pathname); }
  function readDraft() {
    var d = load(draftKey(), null);
    if (!d || typeof d !== "object") return { rec: "", coi: false, coiText: "", text: "", comments: [] };
    d.comments = normalizeComments(d.comments);
    return d;
  }

  function valuesEmpty(d) {
    return !d.rec && !d.coi && !String(d.coiText || "").trim()
      && !String(d.text || "").trim() && nonEmptyComments(d).length === 0;
  }

  function sameComments(a, b) {
    var ca = nonEmptyComments(a), cb = nonEmptyComments(b);
    if (ca.length !== cb.length) return false;
    for (var i = 0; i < ca.length; i++) {
      if (ca[i].blockId !== cb[i].blockId || ca[i].body.trim() !== cb[i].body.trim()) return false;
    }
    return true;
  }

  function sameValues(a, b) {
    if (!a || !b) return false;
    return (a.rec || "") === (b.rec || "") && !!a.coi === !!b.coi
      && (a.coi ? String(a.coiText || "").trim() === String(b.coiText || "").trim() : true)
      && String(a.text || "").trim() === String(b.text || "").trim()
      && sameComments(a, b);
  }

  function myDiscussion(d) {
    d = d || readDraft();
    var disc = d.discussion;
    if (!disc || !disc.id) return null;
    if (disc.login && myLogin() && disc.login.toLowerCase() !== myLogin().toLowerCase()) return null;
    return disc;
  }

  function writeDraft(values, meta) {
    var old = readDraft();
    meta = meta || { discussion: old.discussion || null, posted: old.posted || null };
    var d = {
      rec: values.rec || "",
      coi: !!values.coi,
      coiText: values.coiText || "",
      text: values.text || "",
      comments: normalizeComments(values.comments),
      discussion: meta.discussion || null,
      posted: meta.posted || null,
    };
    var hasAnyCard = d.comments.length > 0;
    var ok = save(draftKey(), valuesEmpty(d) && !hasAnyCard && !d.discussion ? null : d);
    if (form) form.storage.hidden = ok;
  }

  var saveTimer = null;
  function queueSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushDraft, 350);
  }
  function flushDraft() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (form && !submitting) writeDraft(formValues());
  }

  window.addEventListener("pagehide", flushDraft);
  window.addEventListener("beforeunload", function (ev) {
    if (!config) return;
    flushDraft();
    var k = draftKey();
    if (k in mem && !valuesEmpty(mem[k]) && !sameValues(mem[k], mem[k].posted)) { ev.preventDefault(); ev.returnValue = ""; }
  });

  window.addEventListener("storage", function (ev) {
    if (!config || !ev.key) return;
    if (ev.key === KEY + "mode" && ev.newValue === null && isSidebarOpen()) return setMode("hidden");
    if (ev.key === KEY + authKey() && isSidebarOpen()) {
      flushDraft();
      updateBanner();
      return renderPanel();
    }
    if (ev.key === KEY + draftKey() && form && !submitting) {
      fillForm(readDraft());
      updateStatus();
      if (isWrite()) updateWriteBlockMarkers();
      updateEdgeToggle();
    }
  });

  // ---- Document Block Ordering & Highlighting ---------------------------------
  var BLOCKS = ".rv-block[id][data-rv-label]";

  function blockOrderMap() {
    var map = {};
    var idx = 0;
    document.querySelectorAll(BLOCKS).forEach(function (b) {
      if (!b.closest(".rv-panel, .rv-banner")) map[b.id] = idx++;
    });
    return map;
  }

  function sortCommentsByDocument(list) {
    var order = blockOrderMap();
    return list.slice().sort(function (a, b) {
      var ia = a.blockId in order ? order[a.blockId] : 1e9;
      var ib = b.blockId in order ? order[b.blockId] : 1e9;
      return ia - ib;
    });
  }

  var activeBlockId = null;
  function setActiveBlock(blockId) {
    if (activeBlockId === blockId) return;
    if (activeBlockId) {
      var prev = document.getElementById(activeBlockId);
      if (prev) prev.classList.remove("rv-ref-active");
    }
    activeBlockId = blockId || null;
    if (activeBlockId) {
      var next = document.getElementById(activeBlockId);
      if (next) next.classList.add("rv-ref-active");
    }
  }

  function jumpToBlock(blockId) {
    var target = document.getElementById(blockId);
    if (!target) return;
    target.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
    target.classList.remove("rv-ref-pulse");
    void target.offsetWidth;
    target.classList.add("rv-ref-pulse");
    setTimeout(function () { target.classList.remove("rv-ref-pulse"); }, 1100);
  }

  function attachWriteBlocks() {
    document.querySelectorAll(BLOCKS).forEach(function (b) {
      if (b.closest(".rv-panel, .rv-banner")) return;
      b.classList.add("rv-ref");
      b.setAttribute("tabindex", "0");
      b.setAttribute("title", fill(S.refTitle, { label: b.getAttribute("data-rv-label") }));
      b.setAttribute("aria-describedby", "rv-ref-help");
    });
    updateWriteBlockMarkers();
  }

  function updateWriteBlockMarkers() {
    var byBlock = {};
    commentsState.forEach(function (c) { byBlock[c.blockId] = c; });
    document.querySelectorAll(".rv-ref").forEach(function (b) {
      var c = byBlock[b.id];
      b.classList.toggle("rv-ref-commented", !!c);
      var existing = b.querySelector(":scope > .rv-block-pin");
      if (c && !existing) {
        b.appendChild(el("span", { class: "rv-block-pin", "aria-hidden": "true", title: S.commentBadge }, [icon(ICON_COMMENT)]));
      } else if (!c && existing) {
        existing.remove();
      }
    });
  }

  function groupedPassages(filterLogin) {
    var list = (reviews && reviews.reviewers) || [];
    var filtered = filterLogin
      ? list.filter(function (r) { return r.login.toLowerCase() === filterLogin.toLowerCase(); })
      : list;
    var byBlock = {};
    var groups = [];
    filtered.forEach(function (r) {
      (r.comments || []).forEach(function (c) {
        if (!c.blockId || !c.body.trim()) return;
        if (!byBlock[c.blockId]) {
          byBlock[c.blockId] = { blockId: c.blockId, label: c.label, quote: c.quote, items: [] };
          groups.push(byBlock[c.blockId]);
        }
        if (!byBlock[c.blockId].quote && c.quote) byBlock[c.blockId].quote = c.quote;
        byBlock[c.blockId].items.push({
          login: r.login,
          avatar: r.avatar,
          url: r.url,
          recommendation: r.recommendation,
          body: c.body,
        });
      });
    });
    var order = blockOrderMap();
    groups.sort(function (a, b) {
      var ia = a.blockId in order ? order[a.blockId] : 1e9;
      var ib = b.blockId in order ? order[b.blockId] : 1e9;
      return ia - ib;
    });
    return groups;
  }

  function attachViewBlocks() {
    var groups = groupedPassages(viewFilter);
    groups.forEach(function (g) {
      var b = document.getElementById(g.blockId);
      if (!b || b.closest(".rv-panel, .rv-banner")) return;
      var n = g.items.length;
      b.classList.add("rv-ref", "rv-ref-commented", "rv-ref-view");
      b.setAttribute("tabindex", "0");
      b.setAttribute("title", fill(S.viewPassageTitle, { n: n, label: b.getAttribute("data-rv-label") || g.label }));
      b.setAttribute("aria-describedby", "rv-view-help");
      var pinChildren = [icon(ICON_COMMENT)];
      if (n > 1) pinChildren.push(el("span", { class: "rv-block-pin-count" }, [String(n)]));
      b.appendChild(el("span", { class: "rv-block-pin rv-block-pin-view", "aria-hidden": "true" }, pinChildren));
    });
  }

  function detachBlocks() {
    setActiveBlock(null);
    document.querySelectorAll(".rv-ref").forEach(function (b) {
      b.classList.remove("rv-ref", "rv-ref-done", "rv-ref-active", "rv-ref-pulse", "rv-ref-commented", "rv-ref-view");
      b.removeAttribute("tabindex");
      b.removeAttribute("title");
      b.removeAttribute("aria-describedby");
      var pin = b.querySelector(":scope > .rv-block-pin");
      if (pin) pin.remove();
    });
  }

  // ---- Panel Shell (Shared Header + View Mode Shell + Write Mode Shell) -------
  var panel = null;
  var panelChrome = null;
  var viewUI = null;
  var viewSubTab = "all"; // "all" | "passages"
  var viewSubTabChosen = false;
  var viewFilter = null;  // null (all reviewers) | login
  var sectionOnly = true;
  var pinnedSectionKey = null;
  var pinnedSectionTimer = null;
  var sectionRaf = 0;
  var form = null;
  var panelTab = "comments"; // "comments" | "summary" | "preview"
  var writeLoginRendered = null;
  var commentsState = [];
  var lastRemoved = null;
  var reviewLocked = false;
  var submitting = false;
  var searching = false;
  var searchedFor = null;

  // ---- Current-Section Sync (show reviews belonging to the current section) ---
  function documentSections() {
    var out = [];
    var seen = {};
    var topBlocks = [];
    document.querySelectorAll(BLOCKS).forEach(function (b) {
      if (b.closest(".rv-panel, .rv-banner")) return;
      var sec = b.closest("section[id]");
      if (!sec) {
        topBlocks.push(b);
        return;
      }
      if (seen[sec.id]) return;
      seen[sec.id] = true;
      var heading = sec.querySelector(":scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6");
      var title = heading ? blockText(heading) : sec.id;
      out.push({ key: sec.id, title: title, el: sec });
    });
    if (topBlocks.length) {
      out.unshift({ key: "__top__", title: S.sectionFallback, el: topBlocks[0] });
    }
    return out;
  }

  function sectionKeyForBlock(blockId) {
    var node = document.getElementById(blockId);
    if (!node) return null;
    var sec = node.closest("section[id]");
    return sec ? sec.id : "__top__";
  }

  function pinSectionForBlock(blockId) {
    var key = sectionKeyForBlock(blockId);
    if (!key) return;
    pinnedSectionKey = key;
    clearTimeout(pinnedSectionTimer);
    // Keep pinned across programmatic smooth-scroll until manual scroll clears it.
    pinnedSectionTimer = setTimeout(function () { pinnedSectionTimer = null; }, 900);
  }

  function getActiveSection() {
    var sections = documentSections();
    if (!sections.length) return { key: "__top__", title: S.sectionFallback, index: 0, order: {} };
    var order = {};
    sections.forEach(function (s, idx) { order[s.key] = idx; });

    if (pinnedSectionKey && pinnedSectionKey in order) {
      var pi = order[pinnedSectionKey];
      return { key: sections[pi].key, title: sections[pi].title, index: pi, order: order };
    }

    var vh = window.innerHeight || document.documentElement.clientHeight;
    var visibleH = (isSheet() && isSidebarOpen() && panel && !panel.hidden)
      ? Math.max(120, vh - panel.offsetHeight)
      : vh;
    var scrollY = window.scrollY || window.pageYOffset || 0;
    var docH = document.documentElement.scrollHeight || 0;

    // At the top of the document, select the first section; at the bottom, the last.
    if (scrollY <= 10) {
      return { key: sections[0].key, title: sections[0].title, index: 0, order: order };
    }
    if (scrollY + vh >= docH - 10) {
      var last = sections.length - 1;
      return { key: sections[last].key, title: sections[last].title, index: last, order: order };
    }

    var focalY = Math.min(200, Math.round(visibleH * 0.3));
    var chosen = 0;
    for (var i = 0; i < sections.length; i++) {
      var r = sections[i].el.getBoundingClientRect();
      if (r.top <= focalY) chosen = i;
      else break;
    }
    return { key: sections[chosen].key, title: sections[chosen].title, index: chosen, order: order };
  }

  function setSectionOnly(on) {
    sectionOnly = !!on;
    syncSectionVisibility();
  }

  function buildScopeBar() {
    var countEl = el("span", { class: "rv-scope-count" });
    var btnSection = el("button", {
      type: "button",
      class: "rv-scope-btn",
      "aria-pressed": "true",
      onclick: function () { setSectionOnly(true); },
    }, [S.scopeInView]);
    var btnAll = el("button", {
      type: "button",
      class: "rv-scope-btn",
      "aria-pressed": "false",
      onclick: function () { setSectionOnly(false); },
    }, [S.scopeAll]);
    var bar = el("div", { class: "rv-scope-bar", hidden: "" }, [
      countEl,
      el("div", { class: "rv-scope-toggle", role: "group", "aria-label": S.scopeInView }, [btnSection, btnAll]),
    ]);
    bar.countEl = countEl;
    bar.btnSection = btnSection;
    bar.btnAll = btnAll;
    return bar;
  }

  function buildJumpCue(dir) {
    var btn = el("button", {
      type: "button",
      class: "rv-jump-cue rv-jump-cue-" + dir,
      hidden: "",
      onclick: function () {
        if (!btn.dataset.blockId) return;
        pinSectionForBlock(btn.dataset.blockId);
        jumpToBlock(btn.dataset.blockId);
        syncSectionVisibility();
      },
    });
    return btn;
  }

  function buildInViewEmpty() {
    var titleEl = el("p", { class: "rv-empty-title" }, [fill(S.inViewEmptyTitle, { section: S.sectionFallback })]);
    var box = el("div", { class: "rv-empty rv-empty-inview", hidden: "" }, [
      titleEl,
      el("p", { class: "rv-empty-body" }, [S.inViewEmptyBody]),
      el("button", {
        type: "button",
        class: "rv-empty-link",
        onclick: function () { setSectionOnly(false); },
      }, [S.inViewShowAll]),
    ]);
    box.titleEl = titleEl;
    return box;
  }

  function applySectionFilter(cards, activeSec, scopeBar, aboveBtn, belowBtn, emptyInSec) {
    var total = cards.length;
    if (!total) {
      if (scopeBar) scopeBar.hidden = true;
      if (aboveBtn) aboveBtn.hidden = true;
      if (belowBtn) belowBtn.hidden = true;
      if (emptyInSec) emptyInSec.hidden = true;
      return;
    }

    var visible = 0;
    var aboveIds = [];
    var belowIds = [];
    var activeEl = document.activeElement;

    for (var i = 0; i < total; i++) {
      var card = cards[i];
      var blockId = card.getAttribute("data-rv-block-id");
      if (!sectionOnly) {
        card.hidden = false;
        visible++;
        continue;
      }
      var keepFocused = activeEl && card.contains(activeEl);
      var bKey = sectionKeyForBlock(blockId);
      if (bKey === activeSec.key || keepFocused) {
        card.hidden = false;
        visible++;
      } else {
        card.hidden = true;
        var bIdx = bKey && (bKey in activeSec.order) ? activeSec.order[bKey] : 1e9;
        if (bIdx < activeSec.index) aboveIds.push(blockId);
        else belowIds.push(blockId);
      }
    }

    if (scopeBar) {
      scopeBar.hidden = false;
      scopeBar.btnSection.setAttribute("aria-pressed", sectionOnly ? "true" : "false");
      scopeBar.btnAll.setAttribute("aria-pressed", sectionOnly ? "false" : "true");
      setText(scopeBar.countEl, sectionOnly
        ? fill(S.scopeShowing, { section: activeSec.title, visible: visible, total: total })
        : fill(S.scopeShowingAll, { total: total }));
    }
    if (aboveBtn) {
      aboveBtn.hidden = !sectionOnly || !aboveIds.length;
      if (aboveIds.length) {
        setText(aboveBtn, fill(S.cueAbove, { n: aboveIds.length }));
        aboveBtn.dataset.blockId = aboveIds[aboveIds.length - 1];
      }
    }
    if (belowBtn) {
      belowBtn.hidden = !sectionOnly || !belowIds.length;
      if (belowIds.length) {
        setText(belowBtn, fill(S.cueBelow, { n: belowIds.length }));
        belowBtn.dataset.blockId = belowIds[0];
      }
    }
    if (emptyInSec) {
      if (emptyInSec.titleEl) setText(emptyInSec.titleEl, fill(S.inViewEmptyTitle, { section: activeSec.title }));
      emptyInSec.hidden = !sectionOnly || visible > 0;
    }
  }

  function syncSectionVisibility() {
    sectionRaf = 0;
    if (!isSidebarOpen()) return;
    var activeSec = getActiveSection();
    if (isWrite() && form) {
      var writeCards = form.cards.querySelectorAll(".rv-card[data-rv-block-id]");
      applySectionFilter(writeCards, activeSec, form.scopeBar, form.aboveCue, form.belowCue, form.inViewEmpty);
    } else if (isView() && viewUI) {
      var threadCards = viewUI.passagesCards
        ? viewUI.passagesCards.querySelectorAll(".rv-thread-card[data-rv-block-id]")
        : [];
      applySectionFilter(threadCards, activeSec, viewUI.passagesScopeBar, viewUI.passagesAbove, viewUI.passagesBelow, viewUI.passagesInViewEmpty);

      // In All reviews tab, also sync each reviewer's inline passage notes to the current section.
      var allNotes = viewUI.allPane.querySelectorAll(".rv-review-note[data-rv-block-id]");
      if (viewUI.allScopeBar) {
        applySectionFilter(allNotes, activeSec, viewUI.allScopeBar, null, null, null);
        viewUI.allPane.querySelectorAll(".rv-review-notes").forEach(function (group) {
          var anyVisible = Array.prototype.some.call(group.querySelectorAll(".rv-review-note"), function (n) { return !n.hidden; });
          group.hidden = !anyVisible;
        });
      }
    }
  }

  function scheduleSectionSync() {
    if (sectionRaf || !isSidebarOpen()) return;
    sectionRaf = window.requestAnimationFrame(syncSectionVisibility);
  }

  window.addEventListener("scroll", function () {
    if (!pinnedSectionTimer) pinnedSectionKey = null;
    scheduleSectionSync();
  }, { passive: true });
  window.addEventListener("resize", scheduleSectionSync, { passive: true });

  function isSheet() { return window.matchMedia(SHEET).matches; }

  function ensurePanel() {
    if (panel) return;
    var size = load("panel", null) || {};
    if (size.w) document.documentElement.style.setProperty("--rv-panel-w", size.w + "px");
    if (size.h) document.documentElement.style.setProperty("--rv-sheet-h", size.h + "px");
    panel = el("aside", { class: "rv-panel", "aria-label": S.panelTitle });
    panel.hidden = true;
    panelChrome = buildPanelChrome();
    panel.appendChild(resizeHandle());
    panel.appendChild(panelChrome.head);
    panel.appendChild(panelChrome.viewHost);
    panel.appendChild(panelChrome.writeHost);
    document.body.appendChild(panel);
  }

  function buildPanelChrome() {
    var c = {};
    c.viewCount = el("span", { class: "rv-mode-count", hidden: "" });
    c.writeDot = el("span", { class: "rv-mode-dot", "aria-hidden": "true", hidden: "" });

    c.btnView = el("button", {
      type: "button",
      class: "rv-mode-btn",
      "aria-pressed": "false",
      onclick: function () { setMode("view", true); },
    }, [el("span", {}, [S.modeView]), c.viewCount]);

    c.btnWrite = el("button", {
      type: "button",
      class: "rv-mode-btn",
      "aria-pressed": "false",
      onclick: function () { setMode("write", true); },
    }, [el("span", {}, [S.modeWrite]), c.writeDot]);

    var switcher = canWrite()
      ? el("div", { class: "rv-mode-switch", role: "group", "aria-label": S.panelTitle }, [c.btnView, c.btnWrite])
      : el("div", { class: "rv-panel-title-only" }, [
          el("span", { class: "rv-panel-avatar-icon", "aria-hidden": "true" }, [icon(ICON_DOC)]),
          el("strong", {}, [S.modeView]),
          c.viewCount,
        ]);

    var hideBtn = el("button", {
      type: "button",
      class: "rv-icon-btn rv-hide-btn",
      "aria-label": S.hideSidebar,
      title: S.hideSidebar,
      onclick: function () { setMode("hidden"); },
    }, [
      el("span", { class: "rv-hide-desktop" }, [icon(ICON_HIDE)]),
      el("span", { class: "rv-hide-mobile" }, [icon(ICON_HIDE_DOWN)]),
    ]);

    c.head = el("div", { class: "rv-panel-head" }, [
      switcher,
      el("div", { class: "rv-panel-head-actions" }, [hideBtn]),
    ]);
    c.viewHost = el("div", { class: "rv-mode-host", hidden: "" });
    c.writeHost = el("div", { class: "rv-mode-host", hidden: "" });
    return c;
  }

  function updateModeCounts() {
    if (!panelChrome) return;
    var count = reviews ? reviews.count : 0;
    setText(panelChrome.viewCount, count ? String(count) : "");
    panelChrome.viewCount.hidden = !count;
    var d = form ? formValues() : readDraft();
    panelChrome.writeDot.hidden = valuesEmpty(d) && !commentsState.length;
    panelChrome.btnView.setAttribute("aria-pressed", isView() ? "true" : "false");
    panelChrome.btnWrite.setAttribute("aria-pressed", isWrite() ? "true" : "false");
  }

  function resizeHandle() {
    var h = el("div", { class: "rv-panel-handle", role: "separator", tabindex: "0", "aria-label": S.resize });
    var root = document.documentElement;
    function current() { return isSheet() ? panel.offsetHeight : panel.offsetWidth; }
    function set(px) {
      var sheet = isSheet();
      var max = sheet ? window.innerHeight - 80 : Math.round(window.innerWidth * 0.62);
      px = Math.round(Math.max(sheet ? 160 : 320, Math.min(max, px)));
      root.style.setProperty(sheet ? "--rv-sheet-h" : "--rv-panel-w", px + "px");
      h.setAttribute("aria-valuenow", String(px));
      scheduleSectionSync();
      return px;
    }
    function keep() {
      var size = load("panel", null) || {};
      size[isSheet() ? "h" : "w"] = current();
      save("panel", size);
    }
    h.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      h.setPointerCapture(ev.pointerId);
      panel.classList.add("rv-resizing");
      function move(e) { set(isSheet() ? window.innerHeight - e.clientY : window.innerWidth - e.clientX); }
      function up() {
        h.removeEventListener("pointermove", move);
        h.removeEventListener("pointerup", up);
        h.removeEventListener("pointercancel", up);
        panel.classList.remove("rv-resizing");
        keep();
      }
      h.addEventListener("pointermove", move);
      h.addEventListener("pointerup", up);
      h.addEventListener("pointercancel", up);
    });
    h.addEventListener("keydown", function (ev) {
      var grow = isSheet() ? { ArrowUp: 1, ArrowDown: -1 } : { ArrowLeft: 1, ArrowRight: -1 };
      if (!(ev.key in grow)) return;
      ev.preventDefault();
      set(current() + grow[ev.key] * 24);
      keep();
    });
    h.addEventListener("focus", function () {
      h.setAttribute("aria-orientation", isSheet() ? "horizontal" : "vertical");
      h.setAttribute("aria-valuenow", String(current()));
    });
    return h;
  }

  function renderPanel() {
    if (!isSidebarOpen()) return;
    ensurePanel();
    panelChrome.viewHost.hidden = !isView();
    panelChrome.writeHost.hidden = !isWrite();

    if (isView()) {
      if (!viewUI) {
        viewUI = buildViewUI();
        panelChrome.viewHost.appendChild(viewUI.shell);
      }
      maybeHydrateBodiesFromGitHub();
      renderViewPanel();
    } else if (isWrite()) {
      if (!form) {
        form = buildForm();
        panelChrome.writeHost.appendChild(form.form);
        fillForm(readDraft());
      }
      if (writeLoginRendered !== myLogin()) {
        writeLoginRendered = myLogin();
        renderWriteSubhead();
        fillForm(readDraft());
      }
      updateAuthNotice();
      if (signedIn()) findExisting();
      applyLockState();
      updateStatus();
      updateWriteBlockMarkers();
      syncSectionVisibility();
    }
    updateModeCounts();
  }

  function focusPanel() {
    if (!panel || panel.hidden) return;
    if (isView() && viewUI) {
      (viewSubTab === "passages" ? viewUI.tabPassages : viewUI.tabAll).focus({ preventScroll: true });
      return;
    }
    if (isWrite() && form) {
      if (panelTab === "comments") {
        var firstCard = form.cards.querySelector("textarea");
        if (firstCard) return firstCard.focus({ preventScroll: true });
        form.tabComments.focus({ preventScroll: true });
        return;
      }
      if (panelTab === "summary") return (form.rec.value ? form.text : form.rec).focus({ preventScroll: true });
      form.previewPanel.focus({ preventScroll: true });
    }
  }

  function setText(node, s) { if (node && node.textContent !== s) node.textContent = s; }

  // ---- View Reviews Mode (Multi-User Reader) ----------------------------------
  function formatDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat(document.documentElement.lang || "en", { month: "short", day: "numeric", year: "numeric" }).format(d);
    } catch (e) {
      return iso.slice(0, 10);
    }
  }

  function buildViewUI() {
    var v = {};
    var allId = id("view-all");
    var passId = id("view-passages");
    v.passagesCount = el("span", { class: "rv-tab-count", hidden: "" });

    v.tabAll = el("button", {
      type: "button", role: "tab", class: "rv-nav-tab", id: id("vtab"),
      "aria-selected": "true", "aria-controls": allId,
      onclick: function () { viewSubTabChosen = true; showViewSubTab("all"); },
    }, [el("span", {}, [S.viewTabAll])]);

    v.tabPassages = el("button", {
      type: "button", role: "tab", class: "rv-nav-tab", id: id("vtab"),
      "aria-selected": "false", "aria-controls": passId, tabindex: "-1",
      onclick: function () { viewSubTabChosen = true; showViewSubTab("passages"); },
    }, [el("span", {}, [S.viewTabPassages]), v.passagesCount]);

    var tabs = el("div", { class: "rv-tabs rv-panel-tabs rv-panel-tabs-2", role: "tablist", "aria-label": S.modeView }, [v.tabAll, v.tabPassages]);
    tabs.addEventListener("keydown", function (ev) {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].indexOf(ev.key) === -1) return;
      ev.preventDefault();
      var next = (ev.key === "ArrowRight" || ev.key === "End") ? "passages" : "all";
      viewSubTabChosen = true;
      showViewSubTab(next);
      (next === "passages" ? v.tabPassages : v.tabAll).focus();
    });

    v.nav = el("div", { class: "rv-panel-nav" }, [tabs]);
    v.filterBar = el("div", { class: "rv-filter-bar", hidden: "" });

    v.allScopeBar = buildScopeBar();
    v.allList = el("div", { class: "rv-all-list-host" });
    v.allPane = el("div", { id: allId, role: "tabpanel", class: "rv-view", "aria-labelledby": v.tabAll.id }, [
      v.allScopeBar,
      v.allList,
    ]);

    v.passagesScopeBar = buildScopeBar();
    v.passagesAbove = buildJumpCue("above");
    v.passagesCards = el("div", { class: "rv-cards" });
    v.passagesInViewEmpty = buildInViewEmpty();
    v.passagesBelow = buildJumpCue("below");
    v.passagesEmpty = el("div", { class: "rv-passages-empty-host" });
    v.passagesPane = el("div", { id: passId, role: "tabpanel", class: "rv-view", "aria-labelledby": v.tabPassages.id, hidden: "" }, [
      v.passagesScopeBar,
      v.passagesAbove,
      v.passagesEmpty,
      v.passagesInViewEmpty,
      v.passagesCards,
      v.passagesBelow,
    ]);

    v.body = el("div", { class: "rv-panel-body" }, [
      v.allPane,
      v.passagesPane,
      el("p", { id: "rv-view-help", class: "rv-sr-only" }, [S.viewPassageHelp]),
    ]);

    // Intercept anchor clicks pointing to paper blocks inside rendered summaries/comments.
    v.body.addEventListener("click", function (ev) {
      var a = ev.target.closest && ev.target.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href") || "";
      var hashIdx = href.indexOf("#");
      if (hashIdx === -1) return;
      var targetId = href.slice(hashIdx + 1);
      if (targetId && document.getElementById(targetId)) {
        var base = href.slice(0, hashIdx);
        if (!base || base === paperUrl()) {
          ev.preventDefault();
          jumpToBlock(targetId);
        }
      }
    });

    v.footSummary = el("div", { class: "rv-view-summary" });
    v.footCta = el("button", {
      type: "button",
      class: "rv-tray-quiet rv-view-write-btn",
      onclick: function () { setMode("write", true); },
    }, [S.viewWriteCta]);
    v.footGh = el("a", {
      class: "rv-tray-link",
      href: categoryUrl(),
      target: "_blank",
      rel: "noopener",
    }, [S.viewOnGitHub]);

    v.foot = el("div", { class: "rv-tray-foot rv-panel-foot rv-view-foot" }, [
      el("div", { class: "rv-view-foot-top" }, [v.footSummary, v.footGh]),
      canWrite() ? v.footCta : null,
    ]);

    v.shell = el("div", { class: "rv-view-shell" }, [v.nav, v.filterBar, v.body, v.foot]);
    return v;
  }

  function showViewSubTab(sub) {
    if (!viewUI) return;
    viewSubTab = sub;
    var isPass = sub === "passages";
    viewUI.tabAll.setAttribute("aria-selected", isPass ? "false" : "true");
    viewUI.tabPassages.setAttribute("aria-selected", isPass ? "true" : "false");
    viewUI.tabAll.tabIndex = isPass ? -1 : 0;
    viewUI.tabPassages.tabIndex = isPass ? 0 : -1;
    viewUI.allPane.hidden = isPass;
    viewUI.passagesPane.hidden = !isPass;
    syncSectionVisibility();
  }

  function renderFilterBar(list) {
    viewUI.filterBar.textContent = "";
    if (list.length <= 1) {
      viewUI.filterBar.hidden = true;
      return;
    }
    viewUI.filterBar.hidden = false;
    var allBtn = el("button", {
      type: "button",
      class: "rv-filter-pill",
      "aria-pressed": viewFilter === null ? "true" : "false",
      onclick: function () {
        viewFilter = null;
        renderViewPanel();
        if (isView()) { detachBlocks(); attachViewBlocks(); }
      },
    }, [S.viewFilterAll + " (" + list.length + ")"]);
    viewUI.filterBar.appendChild(allBtn);

    list.forEach(function (r) {
      var active = viewFilter && viewFilter.toLowerCase() === r.login.toLowerCase();
      var pill = el("button", {
        type: "button",
        class: "rv-filter-pill",
        "aria-pressed": active ? "true" : "false",
        onclick: function () {
          viewFilter = active ? null : r.login;
          renderViewPanel();
          if (isView()) { detachBlocks(); attachViewBlocks(); }
        },
      }, [
        avatar("rv-filter-avatar", 18, r.login, r.avatar),
        el("span", {}, ["@" + r.login]),
      ]);
      viewUI.filterBar.appendChild(pill);
    });
  }

  function renderReviewCard(r) {
    var recPill = r.recommendation
      ? el("span", { class: "rv-rec-pill", "data-rec": r.recommendation }, [S["rec_" + r.recommendation] || r.recommendation])
      : null;

    var metaBits = [];
    if (r.version) metaBits.push("v" + r.version.replace(/^v/i, ""));
    var dt = formatDate(r.updated);
    if (dt) metaBits.push(dt);

    var authorNode = r.url
      ? el("a", { class: "rv-review-author", href: r.url, target: "_blank", rel: "noopener" }, ["@" + r.login])
      : el("span", { class: "rv-review-author" }, ["@" + r.login]);

    var head = el("div", { class: "rv-review-card-head" }, [
      avatar("rv-review-avatar", 30, r.login, r.avatar),
      el("div", { class: "rv-review-who" }, [
        authorNode,
        metaBits.length ? el("span", { class: "rv-review-date" }, [metaBits.join(" · ")]) : null,
      ]),
      recPill,
    ]);

    var children = [head];

    if (r.coi && r.coiText) {
      children.push(el("p", { class: "rv-review-coi" }, [
        el("strong", {}, [S.coiLabel + ": "]),
        r.coiText,
      ]));
    }

    if (r.hasBody) {
      if (r.summary) {
        var mdBox = el("div", { class: "rv-review-body markdown-body" });
        renderLocalMarkdown(mdBox, r.summary, "");
        children.push(mdBox);
      }
      if (r.structuredComments && r.comments.length) {
        var notesList = el("div", { class: "rv-review-notes" });
        r.comments.forEach(function (c) {
          var jumpBtn = el("button", {
            type: "button",
            class: "rv-card-jump",
            title: fill(S.commentJump, { label: c.label }),
            onclick: function () { jumpToBlock(c.blockId); },
          }, [
            el("span", { class: "rv-card-pilcrow", "aria-hidden": "true" }, ["¶"]),
            el("span", { class: "rv-card-label" }, [c.label]),
          ]);
          var quoteNode = c.quote
            ? el("blockquote", {
                class: "rv-card-quote",
                title: c.quote,
                onclick: function () { quoteNode.classList.toggle("rv-card-quote-open"); },
              }, [el("span", { class: "rv-card-quote-text" }, [c.quote])])
            : null;
          var noteBody = el("div", { class: "rv-note-body markdown-body" });
          renderLocalMarkdown(noteBody, c.body, "");
          var note = el("div", { class: "rv-review-note", "data-rv-block-id": c.blockId }, [jumpBtn, quoteNode, noteBody]);
          note.addEventListener("mouseenter", function () { setActiveBlock(c.blockId); });
          note.addEventListener("mouseleave", function () { setActiveBlock(null); });
          notesList.appendChild(note);
        });
        children.push(notesList);
      }
    } else {
      children.push(el("p", { class: "rv-review-fallback" }, [S.viewNoBody]));
    }

    if (r.url) {
      var footParts = [];
      if (r.replies > 0) footParts.push(el("span", { class: "rv-review-replies" }, [fill(S.viewReplies, { n: r.replies })]));
      footParts.push(el("a", { class: "rv-review-gh-link", href: r.url, target: "_blank", rel: "noopener" }, [
        r.number ? fill(S.viewDiscussion, { n: r.number }) : S.viewReadOnGitHub,
        icon(ICON_EXTERNAL),
      ]));
      children.push(el("div", { class: "rv-review-card-foot" }, footParts));
    }

    return el("article", { class: "rv-review-card" }, children);
  }

  function renderPassageThreadCard(g) {
    var jumpBtn = el("button", {
      type: "button",
      class: "rv-card-jump",
      title: fill(S.commentJump, { label: g.label }),
      onclick: function () { jumpToBlock(g.blockId); },
    }, [
      el("span", { class: "rv-card-pilcrow", "aria-hidden": "true" }, ["¶"]),
      el("span", { class: "rv-card-label" }, [g.label]),
    ]);
    var countLabel = el("span", { class: "rv-thread-count" }, [fill(S.commentCount, { n: g.items.length })]);

    var quoteNode = g.quote
      ? el("blockquote", {
          class: "rv-card-quote",
          title: g.quote,
          onclick: function () { quoteNode.classList.toggle("rv-card-quote-open"); },
        }, [el("span", { class: "rv-card-quote-text" }, [g.quote])])
      : null;

    var itemsList = el("div", { class: "rv-thread-list" }, g.items.map(function (it) {
      var body = el("div", { class: "rv-note-body markdown-body" });
      renderLocalMarkdown(body, it.body, "");
      var author = it.url
        ? el("a", { class: "rv-thread-author", href: it.url, target: "_blank", rel: "noopener" }, ["@" + it.login])
        : el("span", { class: "rv-thread-author" }, ["@" + it.login]);
      var recTag = it.recommendation
        ? el("span", { class: "rv-rec-pill rv-rec-pill-sm", "data-rec": it.recommendation }, [S["rec_" + it.recommendation] || it.recommendation])
        : null;
      return el("div", { class: "rv-thread-item" }, [
        el("div", { class: "rv-thread-item-head" }, [
          avatar("rv-thread-avatar", 20, it.login, it.avatar),
          author,
          recTag,
        ]),
        body,
      ]);
    }));

    var card = el("article", { class: "rv-card rv-thread-card", "data-rv-block-id": g.blockId }, [
      el("div", { class: "rv-card-head" }, [jumpBtn, countLabel]),
      quoteNode,
      itemsList,
    ]);
    card.addEventListener("mouseenter", function () { setActiveBlock(g.blockId); });
    card.addEventListener("mouseleave", function () { setActiveBlock(null); });
    return card;
  }

  function renderViewPanel() {
    if (!viewUI) return;
    var list = (reviews && reviews.reviewers) || [];
    if (viewFilter && !list.some(function (r) { return r.login.toLowerCase() === viewFilter.toLowerCase(); })) {
      viewFilter = null;
    }
    renderFilterBar(list);

    var filtered = viewFilter
      ? list.filter(function (r) { return r.login.toLowerCase() === viewFilter.toLowerCase(); })
      : list;
    var passages = groupedPassages(viewFilter);

    setText(viewUI.passagesCount, passages.length ? String(passages.length) : "");
    viewUI.passagesCount.hidden = !passages.length;
    if (!viewSubTabChosen) {
      showViewSubTab(passages.length ? "passages" : "all");
    }

    // Pane 1: All reviews
    viewUI.allList.textContent = "";
    if (reviewsLoading && !list.length) {
      viewUI.allList.appendChild(el("div", { class: "rv-empty" }, [
        el("p", { class: "rv-empty-body" }, [S.viewLoading]),
      ]));
    } else if (!filtered.length) {
      viewUI.allList.appendChild(el("div", { class: "rv-empty" }, [
        el("div", { class: "rv-empty-icon", "aria-hidden": "true" }, [icon(ICON_DOC)]),
        el("p", { class: "rv-empty-title" }, [S.viewEmptyTitle]),
        el("p", { class: "rv-empty-body" }, [S.viewEmptyBody]),
        canWrite() ? el("button", {
          type: "button",
          class: "rv-empty-link",
          onclick: function () { setMode("write", true); },
        }, [S.viewEmptyAction]) : null,
      ]));
    } else {
      var listWrap = el("div", { class: "rv-review-list" });
      filtered.forEach(function (r) { listWrap.appendChild(renderReviewCard(r)); });
      viewUI.allList.appendChild(listWrap);
    }

    // Pane 2: Grouped by passage
    viewUI.passagesEmpty.textContent = "";
    viewUI.passagesCards.textContent = "";
    if (!passages.length) {
      viewUI.passagesEmpty.appendChild(el("div", { class: "rv-empty" }, [
        el("div", { class: "rv-empty-icon", "aria-hidden": "true" }, [icon(ICON_COMMENT)]),
        el("p", { class: "rv-empty-title" }, [S.viewPassagesEmptyTitle]),
        el("p", { class: "rv-empty-body" }, [S.viewPassagesEmptyBody]),
        list.length ? el("button", {
          type: "button",
          class: "rv-empty-link",
          onclick: function () { viewSubTabChosen = true; showViewSubTab("all"); },
        }, [S.viewPassagesEmptyAction]) : null,
      ]));
    } else {
      passages.forEach(function (g) { viewUI.passagesCards.appendChild(renderPassageThreadCard(g)); });
    }

    // Footer breakdown
    var recCounts = {};
    list.forEach(function (r) {
      if (r.recommendation) recCounts[r.recommendation] = (recCounts[r.recommendation] || 0) + 1;
    });
    var summaryBits = [fill(S.viewSummaryCount, { n: list.length })];
    RECS.forEach(function (k) {
      if (recCounts[k]) summaryBits.push(recCounts[k] + " " + S["rec_" + k]);
    });
    setText(viewUI.footSummary, summaryBits.join(" · "));

    if (canWrite()) {
      var d = form ? formValues() : readDraft();
      var hasDraft = !valuesEmpty(d) || commentsState.length > 0;
      setText(viewUI.footCta, hasDraft ? S.viewContinueCta : S.viewWriteCta);
    }
    syncSectionVisibility();
  }

  function focusPassageThread(blockId) {
    if (!viewUI) return;
    pinSectionForBlock(blockId);
    viewSubTabChosen = true;
    showViewSubTab("passages");
    var card = viewUI.passagesCards.querySelector('.rv-thread-card[data-rv-block-id="' + blockId + '"]');
    if (!card && viewFilter) {
      viewFilter = null;
      renderViewPanel();
      card = viewUI.passagesCards.querySelector('.rv-thread-card[data-rv-block-id="' + blockId + '"]');
    }
    syncSectionVisibility();
    if (card) {
      card.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "nearest" });
      card.classList.remove("rv-card-pulse");
      void card.offsetWidth;
      card.classList.add("rv-card-pulse");
      setTimeout(function () { card.classList.remove("rv-card-pulse"); }, 950);
    }
  }

  // ---- Write Review Mode (Structured Comment Cards + Summary + Preview) -------
  var uid = 0;
  function id(name) { return "rv-" + name + "-" + (++uid); }

  function autoSize(ta) {
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(260, Math.max(72, ta.scrollHeight)) + "px";
  }

  function applyLockState() {
    if (!form) return;
    var locked = !!reviewLocked;
    form.form.classList.toggle("rv-form-locked", locked);
    document.body.classList.toggle("rv-write-locked", isWrite() && locked);
    if (!submitting) {
      form.rec.disabled = locked;
      form.coi.disabled = locked;
      form.coiText.disabled = locked;
      form.text.disabled = locked;
      form.cards.querySelectorAll("textarea.rv-card-input").forEach(function (ta) {
        ta.disabled = locked;
      });
      form.cards.querySelectorAll("button.rv-card-remove").forEach(function (btn) {
        btn.hidden = locked;
        btn.disabled = locked;
      });
    }
    if (locked && form.undoBar) {
      lastRemoved = null;
      form.undoBar.hidden = true;
    }
  }

  function renderWriteSubhead() {
    if (!form) return;
    form.subhead.textContent = "";
    var a = getAuth();
    var lead = a
      ? avatar("rv-write-avatar", 24)
      : el("span", { class: "rv-write-avatar-icon", "aria-hidden": "true" }, [icon(ICON_DOC)]);
    form.subhead.appendChild(lead);
    form.subhead.appendChild(form.mergeBadge);
    form.subhead.appendChild(form.statusEl);
    form.subhead.appendChild(form.editBtn);
    if (a) {
      form.subhead.appendChild(el("button", {
        type: "button",
        class: "rv-write-signout",
        onclick: signOut,
      }, [S.signOut]));
    }
  }

  function buildForm() {
    var f = {};

    // Compact write-mode status strip (avatar + merge badge + status + Edit + Sign out)
    f.mergeBadge = el("span", { class: "rv-merge-badge", "aria-hidden": "true", hidden: "" }, [icon(ICON_SUBMITTED)]);
    f.statusEl = el("span", { class: "rv-panel-status", "aria-live": "polite" });
    f.editBtn = el("button", {
      type: "button",
      class: "rv-write-edit",
      hidden: "",
      onclick: function () {
        reviewLocked = false;
        applyLockState();
        updateStatus();
        if (panelTab === "comments") {
          var firstTa = form.cards.querySelector(".rv-card:not([hidden]) textarea.rv-card-input")
            || form.cards.querySelector("textarea.rv-card-input");
          if (firstTa) firstTa.focus({ preventScroll: true });
        } else if (panelTab === "summary") {
          form.text.focus({ preventScroll: true });
        }
      },
    }, [icon(ICON_EDIT), el("span", {}, [S.editReview])]);
    f.subhead = el("div", { class: "rv-write-subhead" });

    // Top view switcher (segmented tabs)
    var commentsPaneId = id("pane-comments");
    var summaryPaneId = id("pane-summary");
    var previewPaneId = id("pane-preview");

    f.tabCommentsCount = el("span", { class: "rv-tab-count", hidden: "" });
    f.tabSummaryDot = el("span", { class: "rv-tab-dot", "aria-hidden": "true", hidden: "" });

    f.tabComments = el("button", {
      type: "button", role: "tab", class: "rv-nav-tab", id: id("tab"),
      "aria-selected": "true", "aria-controls": commentsPaneId,
      onclick: function () { showView("comments"); },
    }, [el("span", {}, [S.tabComments]), f.tabCommentsCount]);

    f.tabSummary = el("button", {
      type: "button", role: "tab", class: "rv-nav-tab", id: id("tab"),
      "aria-selected": "false", "aria-controls": summaryPaneId, tabindex: "-1",
      onclick: function () { showView("summary"); },
    }, [el("span", {}, [S.tabSummary]), f.tabSummaryDot]);

    f.tabPreview = el("button", {
      type: "button", role: "tab", class: "rv-nav-tab", id: id("tab"),
      "aria-selected": "false", "aria-controls": previewPaneId, tabindex: "-1",
      onclick: function () { showView("preview"); },
    }, [el("span", {}, [S.tabPreview])]);

    var navTabs = [f.tabComments, f.tabSummary, f.tabPreview];
    var navOrder = ["comments", "summary", "preview"];
    var nav = el("div", { class: "rv-panel-nav" }, [
      el("div", { class: "rv-tabs rv-panel-tabs", role: "tablist", "aria-label": S.modeWrite }, navTabs),
    ]);
    nav.addEventListener("keydown", function (ev) {
      var idx = navTabs.indexOf(document.activeElement);
      if (idx === -1) return;
      var next = idx;
      if (ev.key === "ArrowRight") next = (idx + 1) % navTabs.length;
      else if (ev.key === "ArrowLeft") next = (idx + navTabs.length - 1) % navTabs.length;
      else if (ev.key === "Home") next = 0;
      else if (ev.key === "End") next = navTabs.length - 1;
      else return;
      ev.preventDefault();
      showView(navOrder[next]);
      navTabs[next].focus();
    });

    // View 1: Per-paragraph comment cards (scoped to current section by default)
    f.scopeBar = buildScopeBar();
    f.aboveCue = buildJumpCue("above");
    f.undoBar = el("div", { class: "rv-undo", role: "status", hidden: "" });
    f.emptyState = el("div", { class: "rv-empty" }, [
      el("div", { class: "rv-empty-icon", "aria-hidden": "true" }, [icon(ICON_COMMENT)]),
      el("p", { class: "rv-empty-title" }, [S.commentsEmptyTitle]),
      el("p", { class: "rv-empty-body" }, [S.commentsEmptyBody]),
      el("button", {
        type: "button",
        class: "rv-empty-link",
        onclick: function () { showView("summary"); form.rec.focus(); },
      }, [S.commentsEmptyAction]),
    ]);
    f.inViewEmpty = buildInViewEmpty();
    f.cards = el("div", { class: "rv-cards" });
    f.belowCue = buildJumpCue("below");
    f.commentsPanel = el("div", {
      id: commentsPaneId, role: "tabpanel", class: "rv-view",
      "aria-labelledby": f.tabComments.id,
    }, [f.scopeBar, f.aboveCue, f.undoBar, f.emptyState, f.inViewEmpty, f.cards, f.belowCue]);

    // View 2: Overall summary, recommendation & competing interests
    var recId = id("rec");
    f.rec = el("select", { id: recId, class: "form-select rv-select", required: "" }, [el("option", { value: "" }, [S.recChoose])].concat(
      RECS.map(function (r) { return el("option", { value: r }, [S["rec_" + r]]); })));
    f.recErr = el("p", { id: id("err"), class: "rv-field-error", hidden: "" });
    var recField = el("div", { class: "rv-field" }, [
      el("label", { for: recId, class: "rv-field-label" }, [S.recommendation]),
      f.rec, f.recErr,
    ]);

    var coiId = id("coi"), coiTextId = id("coi-text"), coiHintId = id("hint");
    f.coi = el("input", { type: "checkbox", id: coiId, "aria-controls": coiTextId });
    f.coiText = el("textarea", { id: coiTextId, class: "form-control", rows: "2", "aria-describedby": coiHintId });
    f.coiErr = el("p", { id: id("err"), class: "rv-field-error", hidden: "" });
    f.coiWrap = el("div", { class: "rv-coi-detail", hidden: "" }, [
      el("label", { for: coiTextId, class: "rv-field-label" }, [S.coiLabel]),
      el("p", { id: coiHintId, class: "rv-field-hint" }, [S.coiHint]),
      f.coiText, f.coiErr,
    ]);
    var coiField = el("div", { class: "rv-field rv-coi" }, [
      el("label", { for: coiId, class: "rv-check" }, [f.coi, el("span", {}, [S.coiCheck])]),
      f.coiWrap,
    ]);

    var textId = id("text"), hintId = id("hint");
    f.text = el("textarea", {
      id: textId, class: "form-control rv-text", rows: "8",
      "aria-describedby": hintId, placeholder: S.placeholder,
    });
    f.textErr = el("p", { id: id("err"), class: "rv-field-error", hidden: "" });
    var summaryField = el("div", { class: "rv-field rv-field-grow" }, [
      el("label", { for: textId, class: "rv-field-label" }, [S.reviewLabel]),
      f.text,
      el("p", { id: hintId, class: "rv-field-hint" }, [S.reviewHint]),
      f.textErr,
    ]);

    f.summaryPanel = el("div", {
      id: summaryPaneId, role: "tabpanel", class: "rv-view",
      "aria-labelledby": f.tabSummary.id, hidden: "",
    }, [recField, coiField, summaryField]);

    // View 3: Full compiled preview
    f.previewMeta = el("div", { class: "rv-preview-meta" });
    f.preview = el("div", { class: "rv-preview markdown-body" });
    f.preview.addEventListener("click", function (ev) {
      var a = ev.target.closest && ev.target.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href") || "";
      var hashIdx = href.indexOf("#");
      if (hashIdx === -1) return;
      var targetId = href.slice(hashIdx + 1);
      if (targetId && document.getElementById(targetId)) {
        var base = href.slice(0, hashIdx);
        if (!base || base === paperUrl()) {
          ev.preventDefault();
          jumpToBlock(targetId);
        }
      }
    });
    f.previewPanel = el("div", {
      id: previewPaneId, role: "tabpanel", class: "rv-view",
      "aria-labelledby": f.tabPreview.id, tabindex: "0", hidden: "",
    }, [f.previewMeta, f.preview]);

    f.authAlert = el("p", { class: "rv-error", role: "alert", hidden: "" });
    f.announce = el("p", { class: "rv-sr-only", "aria-live": "polite" });
    f.body = el("div", { class: "rv-panel-body" }, [
      f.authAlert,
      f.commentsPanel,
      f.summaryPanel,
      f.previewPanel,
      el("p", { id: "rv-ref-help", class: "rv-sr-only" }, [S.refHelp]),
      f.announce,
    ]);

    f.count = el("span", { class: "rv-count" });
    f.error = el("p", { class: "rv-error", role: "alert", hidden: "" });
    f.storage = el("p", { class: "rv-error", role: "alert", hidden: "" }, [S.noStorage]);
    f.submit = el("button", { type: "submit", class: "rv-tray-submit" }, [icon(ICON_GITHUB), el("span", {}, [S.submit])]);
    f.signInBtn = el("a", {
      class: "rv-tray-submit",
      href: "#",
      role: "button",
      hidden: "",
      onclick: signIn,
    }, [icon(ICON_GITHUB), el("span", {}, [S.signInSubmit])]);
    f.viewGhBtn = el("a", {
      class: "rv-tray-submit rv-foot-view-gh",
      href: "#",
      target: "_blank",
      rel: "noopener",
    }, [icon(ICON_GITHUB), el("span", {}, [S.viewOnGitHub])]);
    f.doneBtn = el("button", {
      type: "button",
      class: "rv-tray-quiet rv-foot-done",
      onclick: function () { setMode("hidden"); },
    }, [S.done]);
    f.submittedActions = el("div", { class: "rv-foot-actions-row", hidden: "" }, [f.viewGhBtn, f.doneBtn]);
    f.discard = el("button", { type: "button", class: "rv-tray-link", onclick: discardDraft }, [S.discard]);

    var foot = el("div", { class: "rv-tray-foot rv-panel-foot" }, [
      el("div", { class: "rv-foot-stats" }, [f.count]),
      f.error,
      f.submit,
      f.signInBtn,
      f.submittedActions,
      el("div", { class: "rv-tray-note" }, [el("span", {}, [fill(S.submitNote, { repo: repoName() })]), f.discard]),
      f.storage,
    ]);

    f.form = el("form", { class: "rv-form", novalidate: "", "aria-label": S.modeWrite }, [f.subhead, nav, f.body, foot]);

    f.form.addEventListener("submit", submitReview);
    f.form.addEventListener("input", function (ev) {
      clearFieldError(ev.target);
      if (f.error && !f.error.hidden) f.error.hidden = true;
      updateCoi();
      updateStatus();
      queueSave();
    });
    f.form.addEventListener("change", function (ev) {
      clearFieldError(ev.target);
      updateCoi();
      updateStatus();
      queueSave();
    });
    f.text.addEventListener("blur", flushDraft);
    return f;
  }

  function updateAuthNotice() {
    if (!form) return;
    form.authAlert.textContent = "";
    if (signInError) {
      form.authAlert.textContent = signInMessage(signInError);
      form.authAlert.hidden = false;
      signInError = null;
    } else if (authLost) {
      form.authAlert.textContent = S.signInAgain;
      form.authAlert.hidden = false;
    } else if (!signedIn() && !canSignIn()) {
      form.authAlert.textContent = S.noService;
      form.authAlert.hidden = false;
    } else {
      form.authAlert.hidden = true;
    }
  }

  function updateStatus() {
    if (!form) return;
    var d = readDraft();
    var disc = myDiscussion(d);
    var v = formValues();
    var isAuthed = signedIn();
    var commentCount = commentsState.length;
    var filledComments = nonEmptyComments(v).length;

    var s;
    if (!isAuthed) {
      s = valuesEmpty(v) && !commentCount ? S.statusSignedOut : S.statusDraftSignedOut;
    } else if (searching && !disc) {
      s = S.statusSearching;
    } else if (disc) {
      s = fill(sameValues(v, d.posted) ? S.statusSubmitted : S.statusUnsaved, { n: disc.number });
    } else {
      s = valuesEmpty(v) && !commentCount ? S.statusNew : S.statusDraft;
    }
    setText(form.statusEl, s);

    setText(form.tabCommentsCount, commentCount ? String(commentCount) : "");
    form.tabCommentsCount.hidden = !commentCount;
    form.tabSummaryDot.hidden = !v.rec;

    var chars = reviewCharCount(v);
    var min = minLength();
    var parts = [];
    if (filledComments > 0) parts.push(fill(S.commentCount, { n: filledComments }));
    parts.push(fill(S.count, { n: chars }));
    if (chars < min) parts.push(fill(S.minHint, { min: min }));
    setText(form.count, parts.join(" · "));
    form.count.classList.toggle("rv-count-short", chars < min);

    if (!submitting) {
      var showLockedActions = isAuthed && reviewLocked && !!disc;
      form.mergeBadge.hidden = !showLockedActions;
      form.editBtn.hidden = !showLockedActions;
      if (showLockedActions) {
        form.submit.hidden = true;
        form.signInBtn.hidden = true;
        form.submittedActions.hidden = false;
        form.viewGhBtn.setAttribute("href", disc.url || categoryUrl());
      } else if (isAuthed) {
        form.submittedActions.hidden = true;
        form.submit.hidden = false;
        form.signInBtn.hidden = true;
        setText(form.submit.lastChild, disc ? fill(S.update, { n: disc.number }) : S.submit);
        form.submit.disabled = searching && !disc;
      } else {
        form.submittedActions.hidden = true;
        form.submit.hidden = true;
        form.signInBtn.hidden = !canSignIn();
      }
    }

    var revert = isAuthed && disc && d.posted;
    setText(form.discard, revert ? S.discardChanges : S.discard);
    form.discard.hidden = reviewLocked || (revert ? sameValues(v, d.posted) : (valuesEmpty(v) && commentCount === 0));
    updateModeCounts();
    updateEdgeToggle();
  }

  function showView(view) {
    if (!form) return;
    panelTab = view;
    var map = {
      comments: [form.tabComments, form.commentsPanel],
      summary: [form.tabSummary, form.summaryPanel],
      preview: [form.tabPreview, form.previewPanel],
    };
    ["comments", "summary", "preview"].forEach(function (k) {
      var active = k === view;
      map[k][0].setAttribute("aria-selected", active ? "true" : "false");
      map[k][0].tabIndex = active ? 0 : -1;
      map[k][1].hidden = !active;
    });
    if (view === "preview") renderPreview();
    if (view === "comments") {
      syncSectionVisibility();
      form.cards.querySelectorAll("textarea.rv-card-input").forEach(autoSize);
    }
  }

  function renderUndoBar() {
    if (!form) return;
    form.undoBar.textContent = "";
    if (!lastRemoved) {
      form.undoBar.hidden = true;
      return;
    }
    var item = lastRemoved;
    form.undoBar.appendChild(el("span", {}, [fill(S.commentRemoved, { label: item.comment.label })]));
    form.undoBar.appendChild(el("button", {
      type: "button",
      class: "rv-undo-btn",
      onclick: function () {
        commentsState.splice(Math.min(item.index, commentsState.length), 0, item.comment);
        commentsState = sortCommentsByDocument(commentsState);
        lastRemoved = null;
        renderCards(item.comment.id);
        if (isWrite()) updateWriteBlockMarkers();
        updateStatus();
        queueSave();
      },
    }, [S.commentUndo]));
    form.undoBar.hidden = false;
  }

  function buildCardElement(c) {
    var ta = el("textarea", {
      class: "form-control rv-card-input",
      rows: "2",
      placeholder: S.commentPlaceholder,
      "aria-label": c.label,
    });
    ta.value = c.body || "";
    ta.addEventListener("input", function () {
      c.body = ta.value;
      autoSize(ta);
      if (isWrite()) updateWriteBlockMarkers();
      updateStatus();
      queueSave();
    });
    ta.addEventListener("blur", flushDraft);

    var jumpBtn = el("button", {
      type: "button",
      class: "rv-card-jump",
      title: fill(S.commentJump, { label: c.label }),
      onclick: function () { jumpToBlock(c.blockId); },
    }, [
      el("span", { class: "rv-card-pilcrow", "aria-hidden": "true" }, ["¶"]),
      el("span", { class: "rv-card-label" }, [c.label]),
    ]);

    var removeBtn = el("button", {
      type: "button",
      class: "rv-card-remove",
      title: fill(S.commentRemove, { label: c.label }),
      "aria-label": fill(S.commentRemove, { label: c.label }),
      onclick: function () { removeComment(c.id); },
    }, [icon(ICON_TRASH)]);

    var quoteNode = c.quote
      ? el("blockquote", {
          class: "rv-card-quote",
          title: c.quote,
          onclick: function () { quoteNode.classList.toggle("rv-card-quote-open"); },
        }, [el("span", { class: "rv-card-quote-text" }, [c.quote])])
      : null;

    var card = el("article", {
      class: "rv-card",
      "data-rv-comment-id": c.id,
      "data-rv-block-id": c.blockId,
    }, [
      el("div", { class: "rv-card-head" }, [jumpBtn, removeBtn]),
      quoteNode,
      ta,
    ]);

    card.addEventListener("mouseenter", function () { setActiveBlock(c.blockId); });
    card.addEventListener("mouseleave", function () {
      if (!card.contains(document.activeElement)) setActiveBlock(null);
    });
    card.addEventListener("focusin", function () {
      card.classList.add("rv-card-focused");
      setActiveBlock(c.blockId);
    });
    card.addEventListener("focusout", function (ev) {
      if (!card.contains(ev.relatedTarget)) {
        card.classList.remove("rv-card-focused");
        setActiveBlock(null);
        scheduleSectionSync();
      }
    });
    return card;
  }

  function renderCards(focusCommentId) {
    if (!form) return;
    form.cards.textContent = "";
    form.emptyState.hidden = commentsState.length > 0;
    renderUndoBar();
    var focusTa = null;
    commentsState.forEach(function (c) {
      var card = buildCardElement(c);
      form.cards.appendChild(card);
      var ta = card.querySelector("textarea.rv-card-input");
      autoSize(ta);
      if (focusCommentId && c.id === focusCommentId) focusTa = ta;
    });
    syncSectionVisibility();
    applyLockState();
    if (focusTa && !reviewLocked) {
      var focusCard = focusTa.closest(".rv-card");
      if (focusCard) {
        focusCard.hidden = false;
        focusCard.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "nearest" });
        focusCard.classList.add("rv-card-pulse");
        setTimeout(function () { focusCard.classList.remove("rv-card-pulse"); }, 900);
      }
      focusTa.focus({ preventScroll: true });
    }
  }

  function removeComment(commentId) {
    var idx = -1;
    for (var i = 0; i < commentsState.length; i++) {
      if (commentsState[i].id === commentId) { idx = i; break; }
    }
    if (idx === -1) return;
    var removed = commentsState.splice(idx, 1)[0];
    setActiveBlock(null);
    lastRemoved = removed.body.trim() ? { comment: removed, index: idx } : null;
    renderCards();
    if (isWrite()) updateWriteBlockMarkers();
    updateStatus();
    flushDraft();
  }

  function openOrCreateComment(b) {
    var blockId = b.id;
    var label = b.getAttribute("data-rv-label") || blockId;
    var existing = commentsState.filter(function (c) { return c.blockId === blockId; })[0];
    lastRemoved = null;
    pinSectionForBlock(blockId);
    showView("comments");

    if (existing) {
      if (!existing.quote) existing.quote = blockText(b);
      syncSectionVisibility();
      var card = form.cards.querySelector('.rv-card[data-rv-comment-id="' + existing.id + '"]');
      if (card) {
        card.hidden = false;
        card.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "nearest" });
        card.classList.remove("rv-card-pulse");
        void card.offsetWidth;
        card.classList.add("rv-card-pulse");
        setTimeout(function () { card.classList.remove("rv-card-pulse"); }, 900);
        if (!reviewLocked) {
          var ta = card.querySelector("textarea");
          if (ta) ta.focus({ preventScroll: true });
        }
      } else {
        renderCards(existing.id);
      }
    } else {
      if (reviewLocked) return;
      var item = {
        id: newCommentId(),
        blockId: blockId,
        label: label,
        quote: blockText(b),
        body: "",
      };
      commentsState.push(item);
      commentsState = sortCommentsByDocument(commentsState);
      renderCards(item.id);
      updateWriteBlockMarkers();
      updateStatus();
      queueSave();
    }

    form.announce.textContent = fill(S.refDone, { label: label });
    b.classList.add("rv-ref-done");
    setTimeout(function () { b.classList.remove("rv-ref-done"); }, 700);
  }

  function minLength() {
    return typeof config.minLength === "number" ? config.minLength : MIN_LENGTH;
  }

  function formValues() {
    return {
      rec: form.rec.value,
      coi: form.coi.checked,
      coiText: form.coiText.value,
      text: form.text.value,
      comments: commentsState.map(function (c) {
        return { id: c.id, blockId: c.blockId, label: c.label, quote: c.quote, body: c.body };
      }),
    };
  }

  function setValue(input, v) {
    if (input.value !== v) input.value = v;
  }

  function fillForm(d) {
    setValue(form.rec, RECS.indexOf(d.rec) === -1 ? "" : d.rec);
    form.coi.checked = !!d.coi;
    setValue(form.coiText, d.coiText || "");
    setValue(form.text, d.text || "");
    commentsState = sortCommentsByDocument(normalizeComments(d.comments));
    lastRemoved = null;
    var disc = myDiscussion(d);
    reviewLocked = !!(signedIn() && disc && d.posted && sameValues(d, d.posted));
    updateCoi();
    renderCards();
    applyLockState();
    if (isWrite()) updateWriteBlockMarkers();
    if (panelTab === "preview") renderPreview();
  }

  function updateCoi() {
    form.coiWrap.hidden = !form.coi.checked;
    form.coi.setAttribute("aria-expanded", form.coi.checked ? "true" : "false");
    if (form.coi.checked) form.coiText.setAttribute("required", "");
    else form.coiText.removeAttribute("required");
  }

  // ---- Compile Structured Review <-> Markdown ---------------------------------
  function compileReviewMarkdown(d) {
    var sections = [];
    var summary = String((d && d.text) || "").trim();
    if (summary) sections.push(summary);

    var comments = sortCommentsByDocument(nonEmptyComments(d));
    if (comments.length) {
      var lines = [COMMENTS_MARKER, "### Inline comments", ""];
      comments.forEach(function (c) {
        var meta = JSON.stringify({ blockId: c.blockId, label: c.label })
          .replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
        var labelEsc = c.label.replace(/([\[\]])/g, "\\$1");
        var link = "[¶ " + labelEsc + "](" + paperUrl() + "#" + c.blockId + ")";
        lines.push("<!-- quarto-opr:comment " + meta + " -->");
        lines.push("> " + link);
        if (c.quote) {
          c.quote.split(/\r?\n/).forEach(function (ql) {
            if (ql.trim()) lines.push("> " + ql.trim());
          });
        }
        lines.push("");
        lines.push(c.body.trim());
        lines.push("");
      });
      sections.push(lines.join("\n").replace(/\s+$/, ""));
    }
    return sections.join("\n\n");
  }

  // ---- Safe Local Markdown Renderer (pure DOM construction) -------------------
  function safeHref(url) {
    var u = String(url || "").trim();
    if (!u) return null;
    if (/^(https?:\/\/|#|\/)/i.test(u)) return u;
    return null;
  }

  function appendInline(parent, text) {
    var re = /(`[^`]+`|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g;
    var last = 0, m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      var tok = m[0];
      if (tok[0] === "`") {
        parent.appendChild(el("code", {}, [tok.slice(1, -1)]));
      } else if (tok[0] === "[") {
        var lm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);
        var href = lm && safeHref(lm[2]);
        if (lm && href) {
          var lbl = lm[1].replace(/\\([\[\]])/g, "$1");
          parent.appendChild(el("a", { href: href }, [lbl]));
        } else {
          parent.appendChild(document.createTextNode(tok));
        }
      } else if (tok.slice(0, 2) === "**") {
        parent.appendChild(el("strong", {}, [tok.slice(2, -2)]));
      } else if (tok[0] === "*") {
        parent.appendChild(el("em", {}, [tok.slice(1, -1)]));
      }
      last = re.lastIndex;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }

  function renderLocalMarkdown(box, md, noteText) {
    box.textContent = "";
    if (noteText) box.appendChild(el("p", { class: "rv-preview-note" }, [noteText]));
    var cleaned = String(md || "").replace(/<!--[\s\S]*?-->/g, "").replace(/\r\n/g, "\n");
    var lines = cleaned.split("\n");
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }

      if (/^```/.test(line.trim())) {
        var codeLines = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          codeLines.push(lines[i]);
          i++;
        }
        i++;
        box.appendChild(el("pre", {}, [el("code", {}, [codeLines.join("\n")])]));
        continue;
      }

      var hm = /^(#{1,4})\s+(.+)$/.exec(line);
      if (hm) {
        var h = document.createElement("h" + hm[1].length);
        appendInline(h, hm[2].trim());
        box.appendChild(h);
        i++;
        continue;
      }

      if (/^>\s?/.test(line)) {
        var bq = document.createElement("blockquote");
        var qLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          qLines.push(lines[i].replace(/^>\s?/, ""));
          i++;
        }
        qLines.forEach(function (ql) {
          var p = document.createElement("p");
          appendInline(p, ql);
          bq.appendChild(p);
        });
        box.appendChild(bq);
        continue;
      }

      if (/^[-*+]\s+/.test(line)) {
        var ul = document.createElement("ul");
        while (i < lines.length && /^[-*+]\s+/.test(lines[i])) {
          var li = document.createElement("li");
          appendInline(li, lines[i].replace(/^[-*+]\s+/, ""));
          ul.appendChild(li);
          i++;
        }
        box.appendChild(ul);
        continue;
      }

      if (/^\d+\.\s+/.test(line)) {
        var ol = document.createElement("ol");
        while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
          var oli = document.createElement("li");
          appendInline(oli, lines[i].replace(/^\d+\.\s+/, ""));
          ol.appendChild(oli);
          i++;
        }
        box.appendChild(ol);
        continue;
      }

      var pLines = [];
      while (i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|>\s?|[-*+]\s|\d+\.\s)/.test(lines[i])) {
        pLines.push(lines[i]);
        i++;
      }
      var p = document.createElement("p");
      appendInline(p, pLines.join(" "));
      box.appendChild(p);
    }
  }

  // ---- Write Preview ----------------------------------------------------------
  var previewSeq = 0;
  var previewFor = null;
  function renderPreview() {
    var v = formValues();
    form.previewMeta.textContent = "";
    var recLabel = v.rec ? S["rec_" + v.rec] : S.previewNoRec;
    var coiSummary = v.coi ? (v.coiText.trim() || S.coiLabel) : S.previewNoCoi;
    form.previewMeta.appendChild(el("div", { class: "rv-preview-meta-row" }, [
      el("span", { class: "rv-preview-meta-k" }, [S.recommendation]),
      el("span", { class: "rv-preview-meta-v" + (v.rec ? "" : " rv-muted") }, [recLabel]),
    ]));
    form.previewMeta.appendChild(el("div", { class: "rv-preview-meta-row" }, [
      el("span", { class: "rv-preview-meta-k" }, [S.coiLabel]),
      el("span", { class: "rv-preview-meta-v" }, [coiSummary]),
    ]));

    var md = compileReviewMarkdown(v);
    var box = form.preview;
    if (!md.trim()) {
      previewFor = null;
      box.textContent = "";
      box.appendChild(el("p", { class: "rv-preview-note" }, [S.previewEmpty]));
      return;
    }

    if (!signedIn()) {
      previewFor = null;
      renderLocalMarkdown(box, md, S.previewLocalNote);
      return;
    }

    if (previewFor === md) return;
    var seq = ++previewSeq;
    previewFor = md;
    box.textContent = "";
    box.appendChild(el("p", { class: "rv-preview-note" }, [S.previewLoading]));
    form.previewPanel.setAttribute("aria-busy", "true");
    github(GH_API + "/markdown", { text: md, mode: "gfm", context: repoName() })
      .then(function (r) {
        if (!r.ok) throw { status: r.status };
        return r.text();
      })
      .then(function (html) {
        if (seq !== previewSeq) return;
        box.innerHTML = html;
      })
      .catch(function (e) {
        if (seq !== previewSeq) return;
        previewFor = null;
        if (e && e.signin) return lostAuth();
        renderLocalMarkdown(box, md, S.previewFailed);
      })
      .then(function () {
        if (seq === previewSeq) form.previewPanel.removeAttribute("aria-busy");
      });
  }

  // ---- Discard, Validation & Busy State ---------------------------------------
  function discardDraft() {
    var d = readDraft();
    var disc = myDiscussion(d);
    var revert = signedIn() && disc && d.posted;
    if (!window.confirm(revert ? fill(S.discardChangesConfirm, { n: disc.number }) : S.discardConfirm)) return;
    clearTimeout(saveTimer);
    var values = revert ? d.posted : { rec: "", coi: false, coiText: "", text: "", comments: [] };
    writeDraft(values, revert ? { discussion: disc, posted: d.posted } : { discussion: null, posted: null });
    [form.rec, form.coiText, form.text].forEach(clearFieldError);
    form.error.hidden = true;
    fillForm(readDraft());
    showView("comments");
    updateStatus();
  }

  function fieldError(input) {
    return input === form.rec ? form.recErr : input === form.coiText ? form.coiErr : input === form.text ? form.textErr : null;
  }
  function setFieldError(input, msg) {
    var p = fieldError(input);
    if (!p) return;
    p.textContent = msg;
    p.hidden = false;
    input.setAttribute("aria-invalid", "true");
    var desc = (input.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
    if (desc.indexOf(p.id) === -1) desc.push(p.id);
    input.setAttribute("aria-describedby", desc.join(" "));
  }
  function clearFieldError(input) {
    var p = form && fieldError(input);
    if (!p || p.hidden) return;
    p.hidden = true;
    input.removeAttribute("aria-invalid");
    var desc = (input.getAttribute("aria-describedby") || "").split(" ").filter(function (x) { return x && x !== p.id; });
    if (desc.length) input.setAttribute("aria-describedby", desc.join(" "));
    else input.removeAttribute("aria-describedby");
  }

  function validate(d) {
    var bad = [];
    if (RECS.indexOf(d.rec) === -1) { setFieldError(form.rec, S.errRec); bad.push({ field: form.rec, tab: "summary" }); }
    if (d.coi && !d.coiText.trim()) { setFieldError(form.coiText, S.errCoi); bad.push({ field: form.coiText, tab: "summary" }); }
    var n = reviewCharCount(d);
    if (n < minLength()) {
      var msg = fill(S.errShort, { min: minLength(), n: n });
      form.error.textContent = msg;
      form.error.hidden = false;
      if (!commentsState.length) {
        setFieldError(form.text, msg);
        bad.push({ field: form.text, tab: "summary" });
      } else {
        var firstTa = form.cards.querySelector("textarea.rv-card-input");
        bad.push({ field: firstTa || form.text, tab: firstTa ? "comments" : "summary" });
      }
    }
    if (bad.length) {
      showView(bad[0].tab);
      if (bad[0].field) bad[0].field.focus();
    }
    return !bad.length;
  }

  function setBusy(on) {
    submitting = on;
    form.form.querySelectorAll("select, input, textarea, button").forEach(function (c) {
      if (c !== form.submit) c.disabled = on;
    });
    form.submit.disabled = on;
    if (on) {
      form.submit.setAttribute("aria-busy", "true");
      form.submit.lastChild.textContent = S.submitting;
    } else {
      form.submit.removeAttribute("aria-busy");
      updateStatus();
    }
  }

  // ---- Paper Click / Keyboard / Hover Handlers (Write + View Modes) -----------
  function refTarget(ev) {
    if ((!isWrite() && !isView()) || submitting) return null;
    var b = ev.target.closest && ev.target.closest(".rv-ref");
    if (!b) return null;
    if (ev.target.closest("a, button, input, textarea, select, label, summary")) return null;
    return b;
  }

  document.addEventListener("click", function (ev) {
    var b = refTarget(ev);
    if (!b) return;
    if (window.getSelection && String(window.getSelection()).length) return;
    if (isWrite()) openOrCreateComment(b);
    else if (isView()) focusPassageThread(b.id);
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var b = refTarget(ev);
    if (!b || ev.target !== b) return;
    ev.preventDefault();
    if (isWrite()) openOrCreateComment(b);
    else if (isView()) focusPassageThread(b.id);
  });

  var hoveredCard = null;
  document.addEventListener("mouseover", function (ev) {
    if (!isSidebarOpen()) return;
    var b = ev.target.closest && ev.target.closest(".rv-ref");
    var next = null;
    if (b) {
      if (isWrite() && form) next = form.cards.querySelector('.rv-card[data-rv-block-id="' + b.id + '"]');
      else if (isView() && viewUI) next = viewUI.body.querySelector('[data-rv-block-id="' + b.id + '"]');
    }
    if (next === hoveredCard) return;
    if (hoveredCard) hoveredCard.classList.remove("rv-card-hover");
    hoveredCard = next;
    if (hoveredCard) hoveredCard.classList.add("rv-card-hover");
  });

  function blockText(b) {
    var c = b.cloneNode(true);
    c.querySelectorAll("script, style, button, .anchorjs-link, .rv-badge, .rv-block-pin, .visually-hidden, .sr-only").forEach(function (x) { x.remove(); });
    var s = c.textContent.replace(/\s+/g, " ").trim();
    if (s.length <= QUOTE_LENGTH) return s;
    var cut = s.slice(0, QUOTE_LENGTH);
    var space = cut.lastIndexOf(" ");
    return (space > QUOTE_LENGTH / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "") + "…";
  }

  // ---- Existing Review Parsing & Adoption -------------------------------------
  var QUERY_SEARCH = "query($q:String!){search(type:DISCUSSION,query:$q,first:20){nodes{... on Discussion{id number url body author{login} category{name slug}}}}}";

  function parseBody(body) {
    body = String(body || "").replace(/\r\n/g, "\n");
    var meta = null;
    var m = /<!--\s*quarto-(?:opr|reviewer)\s+(\{[\s\S]*?\})\s*-->/.exec(body);
    if (m) { try { meta = JSON.parse(m[1]); } catch (e) { meta = null; } }
    var markerRe = /<!--\s*quarto-(?:opr|reviewer):review\s*-->/;
    var rm = markerRe.exec(body);
    var raw = rm ? body.slice(rm.index + rm[0].length).replace(/^\s*\n/, "").replace(/\s+$/, "") : "";

    var cmHeader = /<!--\s*quarto-(?:opr|reviewer):comments\s*-->/.exec(raw);
    if (!cmHeader) return { meta: meta, text: raw, comments: [] };

    var summaryText = raw.slice(0, cmHeader.index).replace(/\s+$/, "");
    var rest = raw.slice(cmHeader.index + cmHeader[0].length);
    var re = /<!--\s*quarto-(?:opr|reviewer):comment\s+(\{[\s\S]*?\})\s*-->/g;
    var matches = [], cm;
    while ((cm = re.exec(rest)) !== null) {
      matches.push({ json: cm[1], start: cm.index, end: re.lastIndex });
    }
    var comments = [];
    for (var k = 0; k < matches.length; k++) {
      var info = null;
      try { info = JSON.parse(matches[k].json); } catch (e) { info = null; }
      if (!info || !info.blockId) continue;
      var chunk = rest.slice(matches[k].end, k + 1 < matches.length ? matches[k + 1].start : rest.length);
      var chunkLines = chunk.replace(/^\s*\n/, "").split("\n");
      var qLines = [];
      var lineIdx = 0;
      while (lineIdx < chunkLines.length && /^>\s?/.test(chunkLines[lineIdx])) {
        qLines.push(chunkLines[lineIdx].replace(/^>\s?/, ""));
        lineIdx++;
      }
      var quote = qLines.slice(1).join(" ").trim();
      if (!quote) {
        var domBlock = document.getElementById(info.blockId);
        if (domBlock) quote = blockText(domBlock);
      }
      var commentBody = chunkLines.slice(lineIdx).join("\n").trim();
      comments.push({
        id: newCommentId(),
        blockId: String(info.blockId),
        label: String(info.label || info.blockId),
        quote: quote,
        body: commentBody,
      });
    }
    return { meta: meta, text: summaryText, comments: comments };
  }

  function isThisPaper(meta) {
    if (!meta) return false;
    return paper().file ? meta.file === paper().file : meta.url === paperUrl();
  }

  function findExisting() {
    var login = myLogin();
    if (!login || searchedFor === login || searching) return;
    searchedFor = login;
    searching = true;
    updateStatus();
    var want = category().toLowerCase();
    gql(QUERY_SEARCH, { q: "repo:" + repoName() + " author:" + login })
      .then(function (res) {
        var remembered = myDiscussion();
        var found = ((res.search && res.search.nodes) || []).filter(function (n) {
          if (!n || !n.id || !n.author || n.author.login.toLowerCase() !== login.toLowerCase()) return false;
          var c = n.category || {};
          if (String(c.name || "").toLowerCase() !== want && String(c.slug || "").toLowerCase() !== want) return false;
          return isThisPaper(parseBody(n.body).meta);
        }).sort(function (a, b) {
          if (remembered) return (b.id === remembered.id) - (a.id === remembered.id) || b.number - a.number;
          return b.number - a.number;
        })[0];
        searching = false;
        if (found) adopt(found);
        updateStatus();
      })
      .catch(function (e) {
        searching = false;
        updateStatus();
        if (e && e.signin) return lostAuth();
        if (window.console) console.warn("quarto-opr: could not look for an earlier review", e);
      });
  }

  function adopt(n) {
    var parsed = parseBody(n.body);
    var meta = parsed.meta || {};
    var posted = {
      rec: RECS.indexOf(meta.recommendation) === -1 ? "" : meta.recommendation,
      coi: !!meta.coi,
      coiText: meta.coiText || "",
      text: parsed.text,
      comments: parsed.comments || [],
    };
    var disc = { id: n.id, number: n.number, url: n.url, login: n.author.login };
    var d = readDraft();
    var mine = myDiscussion(d);
    var local = mine && mine.id !== n.id ? { comments: [] } : d;
    var values = valuesEmpty(local) ? posted : local;
    writeDraft(values, { discussion: disc, posted: posted });
    reviewLocked = sameValues(values, posted);
    addMyReview(disc, posted);
    if (form && !submitting) fillForm(readDraft());
  }

  // ---- Submit -----------------------------------------------------------------
  var QUERY_REPO = "query($owner:String!,$name:String!){repository(owner:$owner,name:$name){id hasDiscussionsEnabled discussionCategories(first:50){nodes{id name slug}}}}";
  var CREATE = "mutation($input:CreateDiscussionInput!){createDiscussion(input:$input){discussion{id number url}}}";
  var UPDATE = "mutation($input:UpdateDiscussionInput!){updateDiscussion(input:$input){discussion{id number url}}}";
  var COMMENT = "mutation($input:AddDiscussionCommentInput!){addDiscussionComment(input:$input){comment{id}}}";

  function submitReview(ev) {
    ev.preventDefault();
    if (submitting || searching) return;
    var values = formValues();
    clearTimeout(saveTimer);
    writeDraft(values);
    form.error.hidden = true;
    if (!validate(values)) return;
    var a = getAuth();
    if (!a) return lostAuth();
    var d = readDraft();
    var disc = myDiscussion(d);
    var login = a.login;
    setBusy(true);
    var done = disc ? updateReview(disc, d.posted, values, login) : createReview(values, login);
    done
      .then(function (posted) {
        var cleanedValues = {
          rec: values.rec,
          coi: values.coi,
          coiText: values.coiText,
          text: values.text,
          comments: nonEmptyComments(values),
        };
        var meta = { discussion: { id: posted.id, number: posted.number, url: posted.url, login: login }, posted: cleanedValues };
        writeDraft(cleanedValues, meta);
        commentsState = sortCommentsByDocument(cleanedValues.comments);
        reviewLocked = true;
        renderCards();
        setBusy(false);
        applyLockState();
        updateStatus();
        addMyReview(posted, cleanedValues);
        celebrateSubmitted(posted);
      })
      .catch(function (e) {
        setBusy(false);
        if (e && e.signin) return lostAuth();
        var msg = friendly(e);
        if (disc && e && (e.errors || []).some(function (x) { return x.type === "NOT_FOUND"; })) {
          reviewLocked = false;
          writeDraft(values, { discussion: null, posted: null });
          msg = fill(S.errGone, { n: disc.number });
          applyLockState();
          updateStatus();
        }
        form.error.textContent = msg + " " + S.kept;
        form.error.hidden = false;
        if (window.console) console.warn("quarto-opr: submit failed", e);
      });
  }

  function createReview(values, login) {
    var parts = repoName().split("/");
    return gql(QUERY_REPO, { owner: parts[0], name: parts[1] })
      .then(function (res) {
        var repo = res.repository;
        if (!repo) throw { kind: "noRepo" };
        if (!repo.hasDiscussionsEnabled) throw { kind: "disabled" };
        var want = category().toLowerCase();
        var nodes = (repo.discussionCategories && repo.discussionCategories.nodes) || [];
        var cat = nodes.filter(function (c) { return c.name.toLowerCase() === want || c.slug.toLowerCase() === want; })[0];
        if (!cat) throw { kind: "noCategory", available: nodes.map(function (c) { return c.name; }).join(", ") };
        return gql(CREATE, { input: { repositoryId: repo.id, categoryId: cat.id, title: discussionTitle(login), body: discussionBody(values) } });
      })
      .then(function (res) {
        var disc = res.createDiscussion && res.createDiscussion.discussion;
        if (!disc) throw { message: "no discussion was returned" };
        return disc;
      });
  }

  function updateReview(disc, posted, values, login) {
    return gql(UPDATE, { input: { discussionId: disc.id, title: discussionTitle(login), body: discussionBody(values) } })
      .then(function (res) {
        var updated = (res.updateDiscussion && res.updateDiscussion.discussion) || disc;
        return gql(COMMENT, { input: { discussionId: disc.id, body: changeNote(posted, values) } })
          .catch(function (e) {
            if (e && e.signin) throw e;
            if (window.console) console.warn("quarto-opr: the review was updated, but the change note was not posted", e);
          })
          .then(function () { return updated; });
      });
  }

  function changeNote(before, after) {
    var p = paper();
    var version = [];
    if (p.version) version.push(String(p.version));
    if (p.commit) version.push("`" + String(p.commit).slice(0, 7) + "`");
    var s = "**Review updated**" + (version.length ? " to version " + version.join(" · ") : "");
    if (before && before.rec && before.rec !== after.rec) {
      s += " (recommendation: " + REC_BODY[before.rec] + " -> " + REC_BODY[after.rec] + ")";
    }
    return s + ".";
  }

  function friendly(e) {
    var v = { repo: repoName(), category: category() };
    e = e || {};
    if (e.network) return S.errNetwork;
    if (e.kind === "noRepo") return fill(S.errNoRepo, v);
    if (e.kind === "disabled") return fill(S.errDisabled, v);
    if (e.kind === "noCategory") { v.available = e.available || S.errNone; return fill(S.errNoCategory, v); }
    var errs = e.errors || [];
    var types = errs.map(function (x) { return x.type; });
    var msg = errs.map(function (x) { return x.message; }).concat(e.message ? [e.message] : []).join("; ");
    if (/not accessible by integration/i.test(msg) || types.indexOf("FORBIDDEN") !== -1) return fill(S.errNoAccess, v);
    if (types.indexOf("NOT_FOUND") !== -1) return fill(S.errNoRepo, v);
    if (/discussions.*(disabled|not enabled)/i.test(msg)) return fill(S.errDisabled, v);
    v.message = msg || String(e.status || e);
    return fill(S.errFailed, v);
  }

  function discussionTitle(login) {
    var p = paper();
    var version = p.version ? " (v" + String(p.version).replace(/^v/i, "") + ")" : "";
    return "Review by @" + login + ": " + paperTitle() + version;
  }

  function cell(s) { return String(s).replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>"); }

  function discussionBody(d) {
    var p = paper();
    var url = paperUrl();
    var coiText = d.coi ? d.coiText.trim() : "";
    var meta = {
      v: 1, file: p.file || null, url: url,
      version: p.version ? String(p.version) : null, commit: p.commit || null,
      recommendation: d.rec, coi: !!d.coi, coiText: coiText,
    };
    var json = JSON.stringify(meta).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
    var version = [];
    if (p.version) version.push(String(p.version));
    if (p.commit) version.push("`" + String(p.commit).slice(0, 7) + "`");
    if (p.date) version.push(String(p.date));
    var title = cell(paperTitle()).replace(/([\[\]])/g, "\\$1");
    var href = url.replace(/[()\s]/g, function (c) { return c === "(" ? "%28" : c === ")" ? "%29" : "%20"; });
    var lines = [
      "<!-- quarto-opr " + json + " -->",
      "| | |",
      "|---|---|",
      "| **Paper** | [" + title + "](" + href + ") |",
    ];
    if (version.length) lines.push("| **Version** | " + cell(version.join(" · ")) + " |");
    lines.push(
      "| **Recommendation** | " + REC_BODY[d.rec] + " |",
      "| **Competing interests** | " + (d.coi ? cell(coiText) : "None declared") + " |",
      "",
      REVIEW_MARKER,
      "",
      compileReviewMarkdown(d)
    );
    return lines.join("\n") + "\n";
  }

  // GitHub PR-merge-style celebration burst when a review is created or updated.
  function celebrateSubmitted(disc) {
    if (!form) return;
    form.announce.textContent = fill(S.statusSubmitted, { n: disc.number });
    form.subhead.classList.remove("rv-merge-celebrate");
    form.mergeBadge.classList.remove("rv-merge-pop");
    form.viewGhBtn.classList.remove("rv-merge-shimmer");
    void form.subhead.offsetWidth;
    form.subhead.classList.add("rv-merge-celebrate");
    form.mergeBadge.classList.add("rv-merge-pop");
    form.viewGhBtn.classList.add("rv-merge-shimmer");

    if (!reducedMotion()) {
      var burst = el("span", { class: "rv-confetti-burst", "aria-hidden": "true" });
      var angles = [-150, -120, -85, -50, -20, 15, 45, 80, 120, 160];
      var colors = ["#8250df", "#2da44e", "#2563eb", "#bf8700", "#a371f7"];
      angles.forEach(function (deg, idx) {
        var rad = (deg * Math.PI) / 180;
        var dist = 22 + (idx % 3) * 9;
        var dx = Math.round(Math.cos(rad) * dist);
        var dy = Math.round(Math.sin(rad) * dist);
        var dot = el("span", { class: "rv-confetti-dot" });
        dot.style.setProperty("--rv-dx", dx + "px");
        dot.style.setProperty("--rv-dy", dy + "px");
        dot.style.setProperty("--rv-c", colors[idx % colors.length]);
        dot.style.animationDelay = (idx % 3) * 35 + "ms";
        burst.appendChild(dot);
      });
      form.mergeBadge.appendChild(burst);
      setTimeout(function () { if (burst.parentNode) burst.parentNode.removeChild(burst); }, 1050);
    }

    setTimeout(function () {
      if (!form) return;
      form.subhead.classList.remove("rv-merge-celebrate");
      form.mergeBadge.classList.remove("rv-merge-pop");
      form.viewGhBtn.classList.remove("rv-merge-shimmer");
    }, 1150);

    form.viewGhBtn.focus({ preventScroll: true });
  }

  // ---- Init -------------------------------------------------------------------
  function init() {
    var node = document.getElementById("opr-config");
    if (!node) return;
    try {
      config = JSON.parse(node.textContent);
    } catch (e) {
      if (window.console) console.warn("quarto-opr: unreadable config", e);
      return;
    }
    if (!config || !config.repo) return;
    S = {};
    for (var k in STRINGS) S[k] = STRINGS[k];
    for (k in config.strings || {}) S[k] = config.strings[k];
    var signingIn = completeSignIn();
    toggleLinks();
    ensureEdgeToggle();
    fetchReviews();
    signingIn.then(function (fresh) {
      if (signedIn()) maybeHydrateBodiesFromGitHub();
      var startMode = initialMode(fresh || !!signInError);
      if (startMode !== "hidden") setMode(startMode, fresh || !!signInError);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
