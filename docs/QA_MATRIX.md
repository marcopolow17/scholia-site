# Scholia website QA matrix

Static marketing + account site. Local: `python3 -m http.server 8080`. Live (smoke only): `https://almp.investmentsbymp.com`. Auth backend: Neon Auth project `scholia-web` (no secrets in repo).

**Rules enforced in tests:** brand Scholia only; no e-Sword; no real institutions as customers; demo emails use `@example.com`; live smoke is read-only (no production account creation unless a disposable test user is deleted after).

## Pages

| Page | Path | Purpose |
| --- | --- | --- |
| Home | `/` (`index.html`) | Marketing hero, value, how-it-works, pricing teaser, universities, trust, FAQ, CTA |
| Features | `/features.html` | Feature deep-dive + CTA |
| Pricing | `/pricing.html` | Plans, seats, FAQ |
| Privacy | `/privacy.html` | Privacy policy (draft) |
| Terms | `/terms.html` | Terms of service (draft) |
| Accessibility | `/accessibility.html` | Accessibility statement |
| Sign up | `/signup.html` | Create free account |
| Log in | `/login.html` | Sign in |
| Verify | `/verify.html` | Email OTP + link panels |
| Auth callback | `/auth-callback.html` | Verification link landing |
| Reset | `/reset.html` | Password reset request + confirm |
| Launcher | `/launcher.html` | Account & downloads (session-gated) |
| 404 | `/404.html` | Not found (GitHub Pages) |

Hidden when `videos.json` is empty: home `#demo`, “Watch overview”, Demo nav item.

---

## Interactive matrix

Legend for **Branches**: LO = logged out, LI = logged in verified, UV = unverified, WP = wrong password, EX = expired link, EMP = empty input, INV = invalid input, SL = slow network, MO = mobile width (~390px).

| ID | Page | Element | Expected behaviour | Branches |
| --- | --- | --- | --- | --- |
| NAV-01 | * | Skip to content | Focuses `#main` | LO, MO |
| NAV-02 | * | Brand | Goes to home (`/index.html` on 404) | LO, LI |
| NAV-03 | * | Features / Pricing | Navigate to features/pricing | LO, LI, MO |
| NAV-04 | Home/Features/Pricing | How it works / FAQ | Jump to `#how` / `#faq` on home | LO |
| NAV-05 | Home/Features/Pricing | Demo nav | Hidden when videos empty; else `#demo` | LO |
| NAV-06 | * | Create free account (nav CTA) | `signup.html` when signed out | LO, MO |
| NAV-07 | * | Account & downloads (nav CTA) | Replaces signup CTA when verified session | LI |
| NAV-08 | * | Mobile menu | Opens/closes; Escape closes; injects Log in | MO |
| NAV-09 | * | Footer Product/Account/Legal | Features, Pricing, Downloads, contact mailto, Sign up, Log in, Reset, Privacy, Terms, Accessibility | LO, LI |
| HOME-01 | Home | Hero Create free account | `signup.html` | LO |
| HOME-02 | Home | Watch overview | Hidden when no videos | LO |
| HOME-03 | Home | Explore all features | `features.html` | LO |
| HOME-04 | Home | Scholar “Not yet available” | Disabled, not a link | LO |
| HOME-05 | Home | Contact sales | `mailto:` with contact from site-config | LO |
| HOME-06 | Home | Full pricing details | `pricing.html` | LO |
| HOME-07 | Home | FAQ details | Six expandable answers; honest download copy | LO |
| HOME-08 | Home | Bottom CTA login | `login.html` | LO |
| HOME-09 | Home | University seats band | Fits 320/375/414 without horizontal overflow | MO |
| FEAT-01 | Features | Create free account / View pricing | signup / pricing | LO |
| PRICE-01 | Pricing | Create free account | signup | LO |
| PRICE-02 | Pricing | Contact sales | mailto | LO |
| PRICE-03 | Pricing | FAQ Starter Credits | Mentions 30 Starter Credits | LO |
| PRICE-04 | Pricing | Scholar disabled | Not yet available | LO |
| AUTH-SU-01 | Signup | Name/email/password/terms | Client validation; min password 12; terms required | EMP, INV |
| AUTH-SU-02 | Signup | Show/Hide + strength meter | Toggles type; meter score updates | LO |
| AUTH-SU-03 | Signup | Submit success | Best-effort OTP; redirect `verify.html?email=` | LO (mocked or disposable) |
| AUTH-SU-04 | Signup | Duplicate email | Friendly error, suggest login | INV (mocked) |
| AUTH-SU-05 | Signup | API validation error | No raw `[body.email]` text | INV (mocked) |
| AUTH-SU-06 | Signup | Network failure | “Could not reach the account service…” | SL (mocked) |
| AUTH-LI-01 | Login | Empty/invalid email or password | Inline alert | EMP, INV |
| AUTH-LI-02 | Login | Wrong password | “Incorrect email or password.” | WP (mocked) |
| AUTH-LI-03 | Login | Unverified user | Info + link to verify; or redirect verify | UV (mocked) |
| AUTH-LI-04 | Login | Success + session cookie | Redirect launcher (or `?next=`) | LI (mocked) |
| AUTH-LI-05 | Login | Success but cookie lost (SEC-11) | Error about cross-site cookies | LO (mocked) |
| AUTH-LI-06 | Login | `?next=launcher.html` / `?verified=1` / `?reset=1` | Info/ok banners | LO |
| AUTH-LI-07 | Login | Forgot password | `reset.html` | LO |
| AUTH-VF-01 | Verify | OTP panel | Single 6-digit code UI; no link-send tab | LO |
| AUTH-VF-02 | Verify | Empty/invalid OTP | Client validation alert | EMP, INV |
| AUTH-VF-03 | Verify | Wrong OTP | Friendly API error | INV (mocked) |
| AUTH-VF-04 | Verify | Resend code | Calls OTP API only when user clicks | LO (mocked) |
| AUTH-SU-07 | Signup | After create | No client OTP/link follow-up calls (one Neon signup email) | LO (mocked) |
| AUTH-CB-01 | Callback | `?error=TOKEN_EXPIRED` | Expired message + Log in CTA | EX |
| AUTH-CB-02 | Callback | Missing token (landing) | Status / session check path | LO |
| AUTH-RS-01 | Reset | Empty email | Validation | EMP |
| AUTH-RS-02 | Reset | Request code | Shows confirm form on success | LO (mocked) |
| AUTH-RS-03 | Reset | Short/empty new password | Validation | EMP, INV |
| AUTH-RS-04 | Reset | Confirm success | Redirect `login.html?reset=1` | LO (mocked) |
| AUTH-RS-05 | Reset | Expired/invalid code | Friendly error | EX (mocked) |
| AUTH-LI-08 | Login | Safari/ITP cookie drop | Clear cross-site session cookie message (SEC-11) | LO (mocked) |
| LNCH-01 | Launcher | Signed out | Redirect `login.html?next=launcher.html` | LO |
| LNCH-02 | Launcher | Unverified session | Redirect verify | UV (mocked) |
| LNCH-03 | Launcher | Verified session | Shows downloads, email, sessions | LI (mocked) |
| LNCH-04 | Launcher | Windows download | Enabled for 1.0.3 HTTPS + size + SHA-256 | LI |
| LNCH-05 | Launcher | macOS download | “Mac coming soon” while no asset | LI |
| LNCH-06 | Launcher | Copy SHA-256 | Clipboard / feedback | LI (mocked) |
| LNCH-07 | Launcher | Sign out / Sign out all | Calls APIs; redirect login | LI (mocked) |
| LNCH-08 | Launcher | Delete account | Mailto “Email us to delete”; no password form | LI |
| LNCH-09 | Launcher | WebView2 docs link | External HTTPS | LI |
| LEGAL-01 | Privacy/Terms/A11y | Content anchors | PIPEDA / AUP / WCAG claims; no Neon Auth vendor string on visitor copy | LO |
| ERR-01 | 404 | Assets | Root-relative CSS/JS; brand to `/index.html` | LO |
| LINK-01 | All pages | Internal `a[href]` | No 404 for same-origin HTML/assets | LO, LI |
| LINK-02 | Sitemap/robots | Crawl files | Indexable URLs only; robots Disallow for auth paths | LO |
| A11Y-01 | All AXE pages | axe WCAG 2 A/AA + 2.1 AA | Zero violations desktop + 390px | LO, LI (launcher stub) |
| COPY-01 | Marketing | Brand / competitors | “Scholia”; no e-Sword; no `scholia.io` | LO |
| COPY-02 | Marketing | Downloads honesty | Windows demo available; macOS coming soon | LO |
| COPY-03 | Marketing | Demo domains | Contact real; demo emails `@example.com` only in tests | LO |
| LIVE-01 | Live host | Page smoke | Marketing + auth pages HTTP 200; h1; no console CSP noise | LO |
| LIVE-02 | Live host | `get-session` | Auth endpoint <500 | LO |
| LIVE-03 | Live host | `releases.json` | Windows 1.0.3 public URL | LO |

---

## Test mapping

| Suite | File | Coverage |
| --- | --- | --- |
| Marketing + auth UI + axe + Neon connectivity | `tests/site.spec.js` | NAV/HOME/FEAT/PRICE/AUTH-*/LEGAL/ERR/COPY/A11Y core |
| Launcher release selection | `tests/launcher-release.spec.js` | LNCH-04/05, releases.json, SEC-11 cookie |
| Link checker | `tests/links.spec.js` | LINK-01/02 across all pages |
| Auth branches (mocked) | `tests/auth-flows.spec.js` | AUTH-LI/VF/RS/SU network + UV/WP/EX/SL |
| Launcher account actions | `tests/launcher-account.spec.js` | LNCH-02/03/06/07/08 |
| Live smoke (read-only) | `tests/live-smoke.spec.js` | LIVE-* when `PLAYWRIGHT_BASE_URL` is production |
| Screenshots | `tests/screenshots.spec.js` | Visual archive |

Run locally: `npm test`. Live smoke: `PLAYWRIGHT_BASE_URL=https://almp.investmentsbymp.com npx playwright test tests/live-smoke.spec.js --project=desktop`.
