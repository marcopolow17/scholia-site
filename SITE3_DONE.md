# SITE-3 complete

Worktree: `/tmp/wt-site3`  
Branch: `cursor/wt-site3-8e70`  
Not pushed (per instructions).

## Done

- **PERF-02** Self-hosted OFL fonts in `fonts/` (Cormorant Garamond 500/600/700 + italics; Source Sans 3 400/500/600/700 + 400 italic). `@font-face` in `styles.css`. CSP on all HTML pages: `font-src 'self'`; Google Fonts removed from `style-src`.
- **A11Y-01** `.tag.soon` text `#4a453e` (≥4.5:1 on `--bg-deep`). Auth asides keep `aria-hidden="true"`; decorative brand is a non-interactive `<div class="brand">`.
- **A11Y-03** Greek passages on `index.html` use `lang="grc"`.
- **SEC-01** Password minimum 12 (client validation, `minlength="12"`, hint text).
- **SEC-04** Neutral signup wording when the email cannot be used.
- **SEC-09** `ScholiaAuth.signOutAll()` → `POST /revoke-sessions` (fallback `/sign-out`). Launcher buttons: “Sign out of all devices” (signs out this browser too).
- **SEC-29** Frame-busting at the top of `site.js`.
- **PRIV-03** Launcher “Delete my account” with password + confirm dialog → `POST /delete-user`. Email fallback note on the launcher. Neon probe: `/delete-user` and `/revoke-sessions` exist (401 without a session).
- **REL-12** `.github/workflows/ci.yml` runs Playwright + axe. WebKit project added. Desktop axe viewport 1366×900.

## Tests

`npx playwright test`: **146 passed, 52 skipped** (axe runs on desktop Chromium only, 13 pages × 1366 and 390).

Privacy/video tests are resilient so they pass before SITE-2 copy lands and after merge (`marco.poloni@investmentsbymp.com`, no `scholia.io`, empty videos hidden).

## Notes

- SITE-2 still owns marketing/privacy/index copy. This branch only changed index for CSP and `lang="grc"`.
- `launcher.js` was updated so the new account buttons work.
