# SITE-2 done

Worktree: `/tmp/wt-site2`  
Branch: `cursor/wt-site2-8e70`

Canonical contact email lives in `site-config.js` (`window.ScholiaConfig.contactEmail`). Static `mailto:` links match that address. `site-config.js` binds `a[data-contact]` on load.

## Checklist

- [x] **OPS-01 / PRIV-02** — Replaced every former product-domain contact address with `marco.poloni@investmentsbymp.com`. Added `site-config.js` and `data-contact` mailto links on edited pages.
- [x] **DEMO-10 / DEMO-16** — Collaboration, chat, and review rooms labeled as a local preview. Offline copy now requires a first online sign-in and a 14-day grace. Trust row: “Works offline after first sign-in (14-day grace)”. FAQ offline answer states the 14-day limit.
- [x] **DEMO-09** — `videos.json` is `{ "hero": null, "gallery": [] }`. `video.js` hides `#demo`, gallery/hero hosts, “Watch overview”, and Demo nav when no real `src`/`youtube` is present.
- [x] **SEC-14** — Download FAQ says the site launcher requires a verified account, and that demo release assets are published openly.
- [x] **PRIV-04 / PRIV-05** — Privacy “Information we collect” matches Neon Auth today (name, email, password hash, verification, sessions). Desktop content stays on device. Fonts described as self-hosted. Retention: active account; sessions ~7 days; deletion within 30 days except legal holds; email up to 24 months. Deletion path: email from the account address with subject “Scholia account deletion”.

## Verification

- Worktree search for the retired product-domain contact host: 0 matches
- Local preview at `http://127.0.0.1:8765`: landing, features, pricing, privacy, terms, accessibility
