// quarto-reviewer: the banner's review count, and reviewer mode: sign in with
// GitHub, write a review in a side panel beside the paper, quote paragraphs into
// it, and post or update it as a GitHub Discussion.
(function () {
  "use strict";

  // Every reader-facing string; `reviewer: strings:` in the page config overrides any of them.
  var STRINGS = {
    stateReviewed: "Reviewed",
    reviewedBy: "Reviewed by {names}",
    and: "and",
    andOthers: "{n} other||{n} others",
    exitReview: "Exit review",
    reviewThanks: "Thanks for reviewing, {login}",
    reviewHow: "Your review is posted as a GitHub Discussion in {repo}. Click a paragraph to quote it in your review.",
    reviewGuide: "How to review",
    reviewingAs: "Reviewing as {login}",
    signOut: "Sign out",
    panelTitle: "Your review",
    resize: "Resize the review panel",
    statusNew: "New review",
    statusDraft: "Draft",
    statusSearching: "Looking for your earlier review…",
    statusSubmitted: "Submitted as #{n}",
    statusUnsaved: "Unsaved changes to #{n}",
    statusSignedOut: "Not signed in",
    recommendation: "Recommendation",
    recChoose: "Choose a recommendation…",
    rec_accept: "Accept",
    rec_minor: "Minor revision",
    rec_major: "Major revision",
    rec_reject: "Reject",
    coiCheck: "I have competing interests to declare",
    coiLabel: "Competing interests",
    coiHint: "Describe any financial, professional or personal relationship relevant to this paper.",
    reviewLabel: "Review",
    write: "Write",
    preview: "Preview",
    reviewHint: "Markdown is supported. At least {min} characters. Click a paragraph of the paper to quote it.",
    placeholder: "Summarise the paper's contribution, then its strengths, weaknesses and specific comments.",
    count: "{n} character||{n} characters",
    refTitle: "Quote “{label}” in your review",
    refHelp: "Press Enter to quote this part of the paper in your review.",
    refDone: "Quoted {label} in your review.",
    previewEmpty: "Nothing to preview yet.",
    previewLoading: "Loading preview…",
    previewFailed: "The preview could not be loaded. Your text is unchanged.",
    errRec: "Choose a recommendation.",
    errCoi: "Describe your competing interests, or untick the box.",
    errShort: "Your review is too short: write at least {min} characters ({n} so far).",
    submit: "Submit review",
    update: "Update review #{n}",
    submitting: "Posting…",
    submitNote: "Posted publicly under your GitHub account in {repo}. Your draft is saved in this browser.",
    discard: "Discard draft",
    discardConfirm: "Discard your draft review? This cannot be undone.",
    discardChanges: "Discard changes",
    discardChangesConfirm: "Discard your unsaved changes and go back to review #{n}?",
    submitted: "Review posted",
    submittedThanks: "Thanks {login}",
    submittedBody: "Your review is {discussion} on GitHub.",
    updatedBody: "Your review {discussion} is updated.",
    viewOnGitHub: "View on GitHub",
    done: "Done",
    signIn: "Sign in with GitHub",
    signInWhy: "Reviews are posted as GitHub Discussions under your account. Your draft is kept.",
    signInDenied: "Sign-in was cancelled.",
    signInFailed: "Sign-in failed ({error}).",
    signInRetry: "Sign-in did not complete. Please try again.",
    signInScope: "Sign-in could not be limited to {repo}. The reviewer app may not be installed there; ask the authors to check.",
    signInOrigin: "This site ({origin}) is not listed in .github/peer-review.json in {repo}. Ask the authors to add it.",
    signInAgain: "Your GitHub sign-in has expired. Sign in again to continue; your draft is kept.",
    noService: "Sign-in is not configured for this site.",
    noStorage: "This browser is not saving your draft. Keep this tab open until you post.",
    kept: "Your draft is kept.",
    errNetwork: "Could not reach GitHub. Check your connection and try again.",
    errNoAccess: "The reviewer app is not installed on {repo}, or your account cannot post there. Ask the authors to check the app installation.",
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
  var REVIEW_MARKER = "<!-- quarto-reviewer:review -->";
  var MIN_LENGTH = 100;
  var QUOTE_LENGTH = 200;
  var EXPIRY_MARGIN = 60 * 1000; // treat a token as expired a minute early
  var SHEET = "(max-width: 991.98px)";
  var GH_API = "https://api.github.com";
  var KEY = "quarto-reviewer:";

  var config = null;
  var S = STRINGS;
  var mem = {}; // values the browser would not store (private mode, quota, blocked)

  function load(k, dflt) {
    if (k in mem) return mem[k];
    try {
      var v = window.localStorage.getItem(KEY + k);
      return v === null ? dflt : JSON.parse(v);
    } catch (e) {
      return dflt;
    }
  }
  // Returns false when the browser would not store it; the value is then kept in memory.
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
  // Strings with a count may be `one||other`.
  function fill(s, vars) {
    var forms = String(s).split("||");
    if (forms.length === 2 && typeof vars.n === "number") {
      var one = false;
      try { one = new Intl.PluralRules(document.documentElement.lang || "en").select(vars.n) === "one"; } catch (e) { one = vars.n === 1; }
      s = one ? forms[0] : forms[1];
    }
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return k in vars ? vars[k] : m; });
  }
  var ICON_GITHUB = '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';
  // A fixed icon (never reader text) inside an element.
  function icon(svg) {
    var s = document.createElement("span");
    s.className = "rv-icon";
    s.innerHTML = svg;
    return s;
  }

  function isOn() { return document.body.classList.contains("rv-review-on"); }
  function repoName() { return config.repo; }
  function category() { return config.category || "General"; }
  function paper() { return config.paper || {}; }
  function paperTitle() {
    return String(paper().title || document.title || "").replace(/\s+/g, " ").trim();
  }
  function paperUrl() { return window.location.href.split(/[?#]/)[0]; }
  function service(route) { return config.service.replace(/\/$/, "") + route; }

  function reviewRequested() {
    // ?review=1 is remembered, so reviewer mode follows the reader to other pages.
    var q = new URLSearchParams(window.location.search).get("review");
    if (q === "1") save("review", true);
    if (q === "0") save("review", null);
    if (q === "1" || q === "0") return q === "1";
    return load("review", false) === true;
  }

  function setMode(on) {
    save("review", on ? true : null);
    var url = new URL(window.location.href);
    if (on) url.searchParams.set("review", "1");
    else url.searchParams.delete("review");
    try { window.history.replaceState(null, "", url); } catch (e) { /* file:// */ }
    if (on) start(true);
    else stop();
  }

  function toggleLinks() {
    document.querySelectorAll("a.rv-review-toggle").forEach(function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        setMode(!isOn());
      });
    });
  }

  function updateToggleText() {
    var on = isOn();
    document.querySelectorAll("a.rv-review-toggle").forEach(function (a) {
      var label = a.querySelector(".rv-toggle-text") || a;
      if (!a.dataset.label) a.dataset.label = label.textContent;
      label.textContent = on ? S.exitReview : a.dataset.label;
      a.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  // ---- Banner -----------------------------------------------------------------
  // In reviewer mode the banner's call to action becomes a thank-you to the
  // signed-in reviewer, with sign-out and a way out of reviewer mode.
  function updateBanner() {
    var a = getAuth();
    var reviewing = isOn() && !!a;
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
        el("a", { class: "rv-banner-button rv-banner-button-quiet", href: "?review=0", onclick: function (ev) { ev.preventDefault(); setMode(false); } }, [S.exitReview]),
      ]));
    });
  }

  function avatar(cls, size, login) {
    if (!login) {
      var a = getAuth();
      login = a && a.login;
    }
    if (!login) return null;
    return el("img", { class: cls, src: "https://github.com/" + encodeURIComponent(login) + ".png?size=" + size * 2, alt: "", width: String(size), height: String(size) });
  }

  // The trust signal: how many reviews, by whom. Fetched for every reader; if it
  // fails, the banner stays as the filter rendered it.
  var reviews = null;
  function fetchReviews() {
    if (!config.service || !window.fetch) return;
    var q = "?repo=" + encodeURIComponent(repoName()) + "&file=" + encodeURIComponent(paper().file || "")
      + "&category=" + encodeURIComponent(category());
    fetch(service("/reviews") + q)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        reviews = { count: Number(j.count) || 0, reviewers: Array.isArray(j.reviewers) ? j.reviewers : [] };
        showReviews();
      })
      .catch(function (e) { if (window.console) console.info("quarto-reviewer: no review index", e); });
  }

  // The index is cached by the worker, so a review posted here is added locally.
  function addMyReview(disc) {
    var a = getAuth();
    if (!a || !a.login) return;
    reviews = reviews || { count: 0, reviewers: [] };
    var mine = reviews.reviewers.filter(function (r) { return String(r.login).toLowerCase() === a.login.toLowerCase(); })[0];
    if (!mine) {
      reviews.reviewers.unshift({ login: a.login, url: disc.url, number: disc.number });
      reviews.count++;
    }
    showReviews();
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
      return r.avatar
        ? el("img", { src: r.avatar, alt: "", width: "30", height: "30" })
        : avatar("", 30, r.login);
    });
    if (reviews.count > faces.length) faces.push(el("span", { class: "rv-banner-more" }, ["+" + (reviews.count - faces.length)]));
    document.querySelectorAll(".rv-banner").forEach(function (b) {
      var people = b.querySelector(".rv-banner-people");
      if (people) {
        people.textContent = "";
        people.appendChild(el("span", { class: "rv-banner-avatars", "aria-hidden": "true" }, faces.map(function (f) { return f.cloneNode(true); })));
        people.appendChild(el("span", {}, text.map(function (t) { return typeof t === "string" ? t : t.cloneNode(true); })));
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

  // Off to GitHub; back on this page in reviewer mode.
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
          // Who signed in, for the banner and to tell their review apart.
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

  // Signing out also ends reviewer mode. The draft is kept for next time.
  function signOut() {
    save(authKey(), null);
    setMode(false);
  }

  // GitHub refused the token, or it expired: sign in again. The draft stays.
  function lostAuth() {
    save(authKey(), null);
    authLost = true;
    updateBanner();
    renderPanel();
  }

  // A usable access token. Rejects with {signin: true} when the reader must sign in again.
  function ensureToken() {
    var a = getAuth();
    return a ? Promise.resolve(a.token) : Promise.reject({ signin: true });
  }

  // POST to the GitHub API as the reader. A 401 means signing in again.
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

  // ---- Draft ------------------------------------------------------------------
  // { rec, coi, coiText, text, discussion: {id, number, url, login}, posted: {rec, coi, coiText, text} }
  // `posted` is what the Discussion holds now, so unsaved changes can be told apart.
  function draftKey() { return "draft:" + repoName() + ":" + (paper().file || window.location.pathname); }
  function readDraft() {
    var d = load(draftKey(), null);
    return d && typeof d === "object" ? d : {};
  }
  function valuesEmpty(d) {
    return !d.rec && !d.coi && !String(d.coiText || "").trim() && !String(d.text || "").trim();
  }
  function sameValues(a, b) {
    if (!a || !b) return false;
    return (a.rec || "") === (b.rec || "") && !!a.coi === !!b.coi
      && (a.coi ? String(a.coiText || "").trim() === String(b.coiText || "").trim() : true)
      && String(a.text || "").trim() === String(b.text || "").trim();
  }
  // The discussion this page's draft belongs to, if it is the signed-in reviewer's.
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
      rec: values.rec || "", coi: !!values.coi, coiText: values.coiText || "", text: values.text || "",
      discussion: meta.discussion || null, posted: meta.posted || null,
    };
    var ok = save(draftKey(), valuesEmpty(d) && !d.discussion ? null : d);
    if (form) form.storage.hidden = ok;
  }
  var saveTimer = null;
  function queueSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushDraft, 400);
  }
  function flushDraft() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (form && panelView === "form" && !submitting) writeDraft(formValues());
  }
  window.addEventListener("pagehide", flushDraft);
  window.addEventListener("beforeunload", function (ev) {
    if (!config) return;
    flushDraft();
    var k = draftKey();
    if (k in mem && !valuesEmpty(mem[k]) && !sameValues(mem[k], mem[k].posted)) { ev.preventDefault(); ev.returnValue = ""; }
  });
  // Another tab changed the draft, the sign-in or reviewer mode: show the same thing here.
  window.addEventListener("storage", function (ev) {
    if (!config || !ev.key) return;
    if (ev.key === KEY + "review" && ev.newValue === null && isOn()) return stop();
    if (ev.key === KEY + authKey() && isOn()) {
      updateBanner();
      return renderPanel();
    }
    if (ev.key === KEY + draftKey() && form && !submitting) {
      fillForm(readDraft());
      updateStatus();
    }
  });

  // ---- Panel ------------------------------------------------------------------
  // A fixed right column beside the paper; a bottom sheet on narrow screens.
  var panel = null;
  var panelView = null; // "signin" | "form"
  var panelLogin = null;
  var form = null;
  var resultBox = null;
  var submitting = false;
  var searching = false;
  var searchedFor = null;

  function isSheet() { return window.matchMedia(SHEET).matches; }

  function ensurePanel() {
    if (panel) return;
    var size = load("panel", null) || {};
    if (size.w) document.documentElement.style.setProperty("--rv-panel-w", size.w + "px");
    if (size.h) document.documentElement.style.setProperty("--rv-sheet-h", size.h + "px");
    panel = el("section", { class: "rv-panel", "aria-label": S.panelTitle });
    panel.hidden = true;
    document.body.appendChild(panel);
  }

  // The drag handle: the left edge of the column, or the top of the sheet.
  function resizeHandle() {
    var h = el("div", { class: "rv-panel-handle", role: "separator", tabindex: "0", "aria-label": S.resize });
    var root = document.documentElement;
    function current() { return isSheet() ? panel.offsetHeight : panel.offsetWidth; }
    function set(px) {
      var sheet = isSheet();
      var max = sheet ? window.innerHeight - 80 : Math.round(window.innerWidth * 0.7);
      px = Math.round(Math.max(sheet ? 120 : 320, Math.min(max, px)));
      root.style.setProperty(sheet ? "--rv-sheet-h" : "--rv-panel-w", px + "px");
      h.setAttribute("aria-valuenow", String(px));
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
    if (!isOn()) return;
    ensurePanel();
    panel.hidden = false;
    var view = signedIn() ? "form" : "signin";
    if (view === "form" && !form) form = buildForm();
    if (view !== panelView || view === "signin" || panelLogin !== myLogin()) {
      panelView = view;
      panelLogin = myLogin();
      panel.textContent = "";
      panel.appendChild(resizeHandle());
      panel.appendChild(panelHead());
      if (view === "signin") panel.appendChild(signInBox());
      else {
        panel.appendChild(form.form);
        fillForm(readDraft());
      }
    }
    if (view === "form") {
      showResultBox();
      findExisting();
    }
    updateStatus();
  }

  function focusPanel() {
    if (!panel || panel.hidden) return;
    if (panelView === "form") return (form.rec.value ? form.text : form.rec).focus({ preventScroll: true });
    var f = panel.querySelector(".rv-login a, .rv-panel-body a, button");
    if (f) f.focus({ preventScroll: true });
  }

  // The reviewer, the review's status, and a way out of reviewer mode.
  function panelHead() {
    var status = el("span", { class: "rv-panel-status", "aria-live": "polite" });
    var head = el("div", { class: "rv-tray-head rv-panel-head" }, [
      avatar("rv-tray-me", 36),
      el("div", { class: "rv-tray-who" }, [el("strong", {}, [S.panelTitle]), status]),
      el("button", { type: "button", class: "rv-x", "aria-label": S.exitReview, title: S.exitReview, onclick: function () { setMode(false); } }, ["×"]),
    ]);
    head.status = status;
    panel.statusEl = status;
    return head;
  }

  function setText(node, s) { if (node && node.textContent !== s) node.textContent = s; }

  function updateStatus() {
    if (!panel || !panel.statusEl) return;
    if (panelView !== "form") return setText(panel.statusEl, S.statusSignedOut);
    var d = readDraft();
    var disc = myDiscussion(d);
    var v = formValues();
    var s;
    if (searching && !disc) s = S.statusSearching;
    else if (disc) s = fill(sameValues(v, d.posted) ? S.statusSubmitted : S.statusUnsaved, { n: disc.number });
    else s = valuesEmpty(v) ? S.statusNew : S.statusDraft;
    setText(panel.statusEl, s);
    if (!submitting) {
      setText(form.submit.lastChild, disc ? fill(S.update, { n: disc.number }) : S.submit);
      form.submit.disabled = searching && !disc;
    }
    var revert = disc && d.posted;
    setText(form.discard, revert ? S.discardChanges : S.discard);
    form.discard.hidden = revert ? sameValues(v, d.posted) : valuesEmpty(v);
  }

  function signInMessage(code) {
    var vars = { repo: repoName(), origin: window.location.origin, error: code };
    if (code === "denied") return S.signInDenied;
    if (code === "scope_check_failed") return fill(S.signInScope, vars);
    if (code === "origin_not_declared") return fill(S.signInOrigin, vars);
    if (code === "bad_verification_code" || code === "invalid_ticket" || code === "state") return S.signInRetry;
    return fill(S.signInFailed, vars);
  }

  // Shown instead of the form while signed out (sign-in cancelled, expired, or
  // signed out). The draft is kept and comes back after signing in.
  function signInBox() {
    var box = el("div", { class: "rv-panel-body" });
    if (signInError) {
      box.appendChild(el("p", { class: "rv-error", role: "alert" }, [signInMessage(signInError)]));
      signInError = null;
    } else if (authLost) {
      box.appendChild(el("p", { class: "rv-error", role: "alert" }, [S.signInAgain]));
    }
    if (!canSignIn()) {
      box.appendChild(el("p", { class: "rv-error", role: "alert" }, [S.noService]));
      return box;
    }
    box.appendChild(el("div", { class: "rv-login" }, [
      el("a", { class: "btn btn-sm btn-dark", href: "#", role: "button", onclick: signIn }, [S.signIn]),
      el("small", { class: "rv-login-why" }, [" " + S.signInWhy]),
    ]));
    return box;
  }

  var uid = 0;
  function id(name) { return "rv-" + name + "-" + (++uid); }

  // The review form, built once and kept while the page is open.
  function buildForm() {
    var f = {};

    // Recommendation
    var recId = id("rec");
    f.rec = el("select", { id: recId, class: "form-select rv-select", required: "" }, [el("option", { value: "" }, [S.recChoose])].concat(
      RECS.map(function (r) { return el("option", { value: r }, [S["rec_" + r]]); })));
    f.recErr = el("p", { id: id("err"), class: "rv-field-error", hidden: "" });
    var recField = el("div", { class: "rv-field" }, [el("label", { for: recId, class: "rv-field-label" }, [S.recommendation]), f.rec, f.recErr]);

    // Competing interests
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

    // Review text, with Write/Preview tabs
    var labelId = id("label"), hintId = id("hint"), writeId = id("write"), previewId = id("preview");
    f.text = el("textarea", { id: id("text"), class: "form-control rv-text", rows: "12", "aria-labelledby": labelId, "aria-describedby": hintId, placeholder: S.placeholder });
    f.textErr = el("p", { id: id("err"), class: "rv-field-error", hidden: "" });
    f.preview = el("div", { class: "rv-preview markdown-body" });
    f.writePanel = el("div", { id: writeId, role: "tabpanel", class: "rv-tabpanel" }, [f.text]);
    f.previewPanel = el("div", { id: previewId, role: "tabpanel", class: "rv-tabpanel", tabindex: "0", hidden: "" }, [f.preview]);
    f.tabWrite = el("button", { type: "button", role: "tab", class: "rv-tab", id: id("tab"), "aria-selected": "true", "aria-controls": writeId, onclick: function () { showTab(false); } }, [S.write]);
    f.tabPreview = el("button", { type: "button", role: "tab", class: "rv-tab", id: id("tab"), "aria-selected": "false", "aria-controls": previewId, tabindex: "-1", onclick: function () { showTab(true); } }, [S.preview]);
    f.writePanel.setAttribute("aria-labelledby", f.tabWrite.id);
    f.previewPanel.setAttribute("aria-labelledby", f.tabPreview.id);
    var tabs = el("div", { class: "rv-tabs", role: "tablist", "aria-labelledby": labelId }, [f.tabWrite, f.tabPreview]);
    tabs.addEventListener("keydown", function (ev) {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].indexOf(ev.key) === -1) return;
      ev.preventDefault();
      var preview = ev.key === "ArrowRight" || ev.key === "End";
      showTab(preview);
      (preview ? f.tabPreview : f.tabWrite).focus();
    });
    f.count = el("span", { class: "rv-count", "aria-hidden": "true" });
    var textField = el("div", { class: "rv-field rv-field-grow" }, [
      el("div", { class: "rv-field-row" }, [el("span", { id: labelId, class: "rv-field-label" }, [S.reviewLabel]), tabs]),
      f.writePanel, f.previewPanel,
      el("p", { id: hintId, class: "rv-field-hint" }, [el("span", {}, [fill(S.reviewHint, { min: minLength() })]), f.count]),
      f.textErr,
    ]);

    // Foot: post or update, and what happens to it
    f.submit = el("button", { type: "submit", class: "rv-tray-submit" }, [icon(ICON_GITHUB), el("span", {}, [S.submit])]);
    f.error = el("p", { class: "rv-error", role: "alert", hidden: "" });
    f.storage = el("p", { class: "rv-error", role: "alert", hidden: "" }, [S.noStorage]);
    f.discard = el("button", { type: "button", class: "rv-tray-link", onclick: discardDraft }, [S.discard]);
    f.announce = el("p", { class: "rv-sr-only", "aria-live": "polite" });
    var foot = el("div", { class: "rv-tray-foot rv-panel-foot" }, [
      f.error,
      f.submit,
      el("div", { class: "rv-tray-note" }, [el("span", {}, [fill(S.submitNote, { repo: repoName() })]), f.discard]),
      f.storage,
    ]);

    f.result = el("div", { class: "rv-panel-result" });
    f.body = el("div", { class: "rv-panel-body" }, [
      f.result,
      recField, coiField, textField,
      el("p", { id: "rv-ref-help", class: "rv-sr-only" }, [S.refHelp]),
      f.announce,
    ]);
    f.form = el("form", { class: "rv-form", novalidate: "", "aria-label": S.panelTitle }, [f.body, foot]);

    f.form.addEventListener("submit", submitReview);
    f.form.addEventListener("input", function (ev) {
      clearFieldError(ev.target);
      updateCoi();
      updateCount();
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

  function minLength() {
    return typeof config.minLength === "number" ? config.minLength : MIN_LENGTH;
  }

  function formValues() {
    return { rec: form.rec.value, coi: form.coi.checked, coiText: form.coiText.value, text: form.text.value };
  }

  function setValue(input, v) {
    if (input.value !== v) input.value = v;
  }
  function fillForm(d) {
    setValue(form.rec, RECS.indexOf(d.rec) === -1 ? "" : d.rec);
    form.coi.checked = !!d.coi;
    setValue(form.coiText, d.coiText || "");
    setValue(form.text, d.text || "");
    updateCoi();
    updateCount();
    if (!form.previewPanel.hidden) renderPreview();
  }

  function updateCoi() {
    form.coiWrap.hidden = !form.coi.checked;
    form.coi.setAttribute("aria-expanded", form.coi.checked ? "true" : "false");
    if (form.coi.checked) form.coiText.setAttribute("required", "");
    else form.coiText.removeAttribute("required");
  }

  function updateCount() {
    var n = form.text.value.trim().length;
    form.count.textContent = fill(S.count, { n: n });
    form.count.classList.toggle("rv-count-short", n < minLength());
  }

  function showTab(preview) {
    form.tabWrite.setAttribute("aria-selected", preview ? "false" : "true");
    form.tabPreview.setAttribute("aria-selected", preview ? "true" : "false");
    form.tabWrite.tabIndex = preview ? -1 : 0;
    form.tabPreview.tabIndex = preview ? 0 : -1;
    form.writePanel.hidden = preview;
    form.previewPanel.hidden = !preview;
    if (preview) renderPreview();
  }

  // GitHub renders (and sanitises) the Markdown exactly as the Discussion will show it.
  var previewSeq = 0;
  var previewFor = null;
  function renderPreview() {
    var text = form.text.value;
    var box = form.preview;
    var note = function (s) { box.textContent = ""; box.appendChild(el("p", { class: "rv-preview-note" }, [s])); };
    if (!text.trim()) { previewFor = null; return note(S.previewEmpty); }
    if (previewFor === text) return;
    var seq = ++previewSeq;
    previewFor = text;
    note(S.previewLoading);
    form.previewPanel.setAttribute("aria-busy", "true");
    github(GH_API + "/markdown", { text: text, mode: "gfm", context: repoName() })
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
        note(S.previewFailed);
      })
      .then(function () {
        if (seq === previewSeq) form.previewPanel.removeAttribute("aria-busy");
      });
  }

  // With a posted review, this goes back to what was posted; otherwise it clears the form.
  function discardDraft() {
    var d = readDraft();
    var disc = myDiscussion(d);
    var revert = disc && d.posted;
    if (!window.confirm(revert ? fill(S.discardChangesConfirm, { n: disc.number }) : S.discardConfirm)) return;
    clearTimeout(saveTimer);
    var values = revert ? d.posted : {};
    writeDraft(values, revert ? { discussion: disc, posted: d.posted } : { discussion: null, posted: null });
    [form.rec, form.coiText, form.text].forEach(clearFieldError);
    form.error.hidden = true;
    fillForm(values);
    showTab(false);
    updateStatus();
    form.rec.focus();
  }

  function fieldError(input) {
    return input === form.rec ? form.recErr : input === form.coiText ? form.coiErr : input === form.text ? form.textErr : null;
  }
  function setFieldError(input, msg) {
    var p = fieldError(input);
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

  // Marks every problem and focuses the first.
  function validate(d) {
    var bad = [];
    if (RECS.indexOf(d.rec) === -1) { setFieldError(form.rec, S.errRec); bad.push(form.rec); }
    if (d.coi && !d.coiText.trim()) { setFieldError(form.coiText, S.errCoi); bad.push(form.coiText); }
    var n = d.text.trim().length;
    if (n < minLength()) { setFieldError(form.text, fill(S.errShort, { min: minLength(), n: n })); bad.push(form.text); }
    if (bad.length) {
      if (bad[0] === form.text) showTab(false);
      bad[0].focus();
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

  // ---- Paragraph references -----------------------------------------------------
  // In review mode every referenceable block can be clicked (or Enter/Space)
  // to quote it, with a link to its anchor, at the review's cursor.
  var BLOCKS = ".rv-block[id][data-rv-label]";

  function attachBlocks() {
    document.querySelectorAll(BLOCKS).forEach(function (b) {
      if (b.closest(".rv-panel, .rv-banner")) return;
      b.classList.add("rv-ref");
      b.setAttribute("tabindex", "0");
      b.setAttribute("title", fill(S.refTitle, { label: b.getAttribute("data-rv-label") }));
      b.setAttribute("aria-describedby", "rv-ref-help");
    });
  }
  function detachBlocks() {
    document.querySelectorAll(".rv-ref").forEach(function (b) {
      b.classList.remove("rv-ref", "rv-ref-done");
      b.removeAttribute("tabindex");
      b.removeAttribute("title");
      b.removeAttribute("aria-describedby");
    });
  }
  function refTarget(ev) {
    if (!isOn() || panelView !== "form" || submitting) return null;
    var b = ev.target.closest && ev.target.closest(".rv-ref");
    if (!b) return null;
    if (ev.target.closest("a, button, input, textarea, select, label, summary")) return null;
    return b;
  }
  document.addEventListener("click", function (ev) {
    var b = refTarget(ev);
    if (!b) return;
    if (window.getSelection && String(window.getSelection()).length) return;
    insertRef(b);
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var b = refTarget(ev);
    if (!b || ev.target !== b) return;
    ev.preventDefault();
    insertRef(b);
  });

  function blockText(b) {
    var c = b.cloneNode(true);
    c.querySelectorAll("script, style, button, .anchorjs-link, .rv-badge, .visually-hidden, .sr-only").forEach(function (x) { x.remove(); });
    var s = c.textContent.replace(/\s+/g, " ").trim();
    if (s.length <= QUOTE_LENGTH) return s;
    var cut = s.slice(0, QUOTE_LENGTH);
    var space = cut.lastIndexOf(" ");
    return (space > QUOTE_LENGTH / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "") + "…";
  }

  function insertRef(b) {
    var label = b.getAttribute("data-rv-label");
    var link = "[¶ " + label.replace(/([\[\]])/g, "\\$1") + "](" + paperUrl() + "#" + b.id + ")";
    var text = blockText(b);
    var quote = "> " + link + (text ? "\n> " + text : "");
    var ta = form.text;
    var start = ta.selectionStart, end = ta.selectionEnd;
    var before = ta.value.slice(0, start);
    var after = ta.value.slice(end).replace(/^\n+/, "");
    var lead = !before || /\n\n$/.test(before) ? "" : /\n$/.test(before) ? "\n" : "\n\n";
    var insert = lead + quote + "\n\n";
    ta.value = before + insert + after;
    showTab(false);
    ta.focus({ preventScroll: true });
    var at = before.length + insert.length;
    ta.setSelectionRange(at, at);
    clearFieldError(ta);
    updateCount();
    updateStatus();
    queueSave();
    form.announce.textContent = fill(S.refDone, { label: label });
    b.classList.add("rv-ref-done");
    setTimeout(function () { b.classList.remove("rv-ref-done"); }, 700);
  }

  // ---- Existing review -----------------------------------------------------------
  var QUERY_SEARCH = "query($q:String!){search(type:DISCUSSION,query:$q,first:20){nodes{... on Discussion{id number url body author{login} category{name slug}}}}}";

  function parseBody(body) {
    body = String(body || "").replace(/\r\n/g, "\n");
    var meta = null;
    var m = /<!--\s*quarto-reviewer\s+(\{[\s\S]*?\})\s*-->/.exec(body);
    if (m) { try { meta = JSON.parse(m[1]); } catch (e) { meta = null; } }
    var i = body.indexOf(REVIEW_MARKER);
    var text = i === -1 ? "" : body.slice(i + REVIEW_MARKER.length).replace(/^\s*\n/, "").replace(/\s+$/, "");
    return { meta: meta, text: text };
  }

  function isThisPaper(meta) {
    if (!meta) return false;
    return paper().file ? meta.file === paper().file : meta.url === paperUrl();
  }

  // One review per reviewer: if they have posted one for this paper, edit that.
  function findExisting() {
    var login = myLogin();
    if (!login || searchedFor === login || searching) return;
    searchedFor = login;
    searching = true;
    updateStatus();
    var want = category().toLowerCase();
    gql(QUERY_SEARCH, { q: "repo:" + repoName() + " author:" + login + " in:body quarto-reviewer" })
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
        if (window.console) console.warn("quarto-reviewer: could not look for an earlier review", e);
      });
  }

  // Load a posted review. A local draft that differs from it wins, as unsaved changes.
  function adopt(n) {
    var parsed = parseBody(n.body);
    var meta = parsed.meta || {};
    var posted = {
      rec: RECS.indexOf(meta.recommendation) === -1 ? "" : meta.recommendation,
      coi: !!meta.coi, coiText: meta.coiText || "", text: parsed.text,
    };
    var disc = { id: n.id, number: n.number, url: n.url, login: n.author.login };
    var d = readDraft();
    var mine = myDiscussion(d);
    var local = mine && mine.id !== n.id ? {} : d;
    var values = valuesEmpty(local) ? posted : local;
    writeDraft(values, { discussion: disc, posted: posted });
    if (form && !submitting) fillForm(values);
  }

  // ---- Submit ----------------------------------------------------------------------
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
        var meta = { discussion: { id: posted.id, number: posted.number, url: posted.url, login: login }, posted: values };
        writeDraft(values, meta);
        setBusy(false);
        addMyReview(posted);
        showResult(posted, !!disc);
      })
      .catch(function (e) {
        setBusy(false);
        if (e && e.signin) return lostAuth();
        var msg = friendly(e);
        if (disc && e && (e.errors || []).some(function (x) { return x.type === "NOT_FOUND"; })) {
          // Deleted on GitHub: forget it, so the next submit posts a new one.
          writeDraft(values, { discussion: null, posted: null });
          msg = fill(S.errGone, { n: disc.number });
          updateStatus();
        }
        form.error.textContent = msg + " " + S.kept;
        form.error.hidden = false;
        if (window.console) console.warn("quarto-reviewer: submit failed", e);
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

  // The top post is replaced (GitHub keeps its edit history) and a comment notes the change.
  function updateReview(disc, posted, values, login) {
    return gql(UPDATE, { input: { discussionId: disc.id, title: discussionTitle(login), body: discussionBody(values) } })
      .then(function (res) {
        var updated = (res.updateDiscussion && res.updateDiscussion.discussion) || disc;
        return gql(COMMENT, { input: { discussionId: disc.id, body: changeNote(posted, values) } })
          .catch(function (e) {
            if (e && e.signin) throw e;
            if (window.console) console.warn("quarto-reviewer: the review was updated, but the change note was not posted", e);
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
      s += " — recommendation: " + REC_BODY[before.rec] + " → " + REC_BODY[after.rec];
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

  // A Markdown table cell: no pipes or line breaks may escape it.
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
    // `<` and `>` only occur inside JSON strings, so escaping them keeps `-->` out of the comment.
    var json = JSON.stringify(meta).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
    var version = [];
    if (p.version) version.push(String(p.version));
    if (p.commit) version.push("`" + String(p.commit).slice(0, 7) + "`");
    if (p.date) version.push(String(p.date));
    var title = cell(paperTitle()).replace(/([\[\]])/g, "\\$1");
    var href = url.replace(/[()\s]/g, function (c) { return c === "(" ? "%28" : c === ")" ? "%29" : "%20"; });
    var lines = [
      "<!-- quarto-reviewer " + json + " -->",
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
      d.text.trim()
    );
    return lines.join("\n") + "\n";
  }

  // A thank-you with the Discussion, above the form; "Done" puts it away.
  function showResult(disc, updated) {
    var a = getAuth();
    var parts = String(updated ? S.updatedBody : S.submittedBody).split("{discussion}");
    var body = [parts[0], el("a", { href: disc.url, target: "_blank", rel: "noopener" }, ["#" + disc.number])];
    if (parts.length > 1) body.push(parts[1]);
    var view = el("a", { class: "rv-tray-submit", href: disc.url, target: "_blank", rel: "noopener" }, [icon(ICON_GITHUB), el("span", {}, [S.viewOnGitHub])]);
    resultBox = el("div", { class: "rv-result", role: "status" }, [
      el("div", { class: "rv-tray-head" }, [
        avatar("rv-tray-me", 36),
        el("div", { class: "rv-tray-who" }, [
          el("strong", {}, [a && a.login ? fill(S.submittedThanks, { login: "@" + a.login }) : S.submitted]),
          el("span", {}, body),
        ]),
      ]),
      el("div", { class: "rv-tray-foot rv-tray-foot-row" }, [
        view,
        el("button", { type: "button", class: "rv-tray-quiet", onclick: function () {
          resultBox = null;
          showResultBox();
          form.text.focus({ preventScroll: true });
        } }, [S.done]),
      ]),
    ]);
    showResultBox();
    form.body.scrollTop = 0;
    view.focus({ preventScroll: true });
  }
  function showResultBox() {
    if (!form) return;
    form.result.textContent = "";
    if (resultBox) form.result.appendChild(resultBox);
  }

  // ---- Mode ----------------------------------------------------------------------
  // fromClick: the reader chose "Write a review" just now, so a signed-out
  // reader goes straight to GitHub and comes back here in reviewer mode.
  function start(fromClick, focus) {
    document.body.classList.add("rv-review-on");
    updateToggleText();
    if (!signedIn() && fromClick && canSignIn()) return signIn();
    attachBlocks();
    updateBanner();
    renderPanel();
    if (fromClick || focus) focusPanel();
  }

  function stop() {
    flushDraft();
    document.body.classList.remove("rv-review-on");
    detachBlocks();
    if (panel) panel.hidden = true;
    updateToggleText();
    updateBanner();
  }

  function init() {
    // The script loads in <head>; the config is read once the page is parsed.
    var node = document.getElementById("reviewer-config");
    if (!node) return;
    try {
      config = JSON.parse(node.textContent);
    } catch (e) {
      if (window.console) console.warn("quarto-reviewer: unreadable config", e);
      return;
    }
    if (!config || !config.repo) return;
    S = {};
    for (var k in STRINGS) S[k] = STRINGS[k];
    for (k in config.strings || {}) S[k] = config.strings[k];
    var signingIn = completeSignIn();
    fetchReviews();
    if (config.open === false) return; // closed: the banner has no call to action
    toggleLinks();
    signingIn.then(function (fresh) {
      if (reviewRequested()) start(false, fresh || !!signInError);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
