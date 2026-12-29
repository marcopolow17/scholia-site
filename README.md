# Scholia website

Static marketing site, free account sign-up with email verification, and a gated Download Launcher for the Scholia desktop demo.

- Live (custom domain): https://almp.investmentsbymp.com
- GitHub Pages URL: https://marcopolow17.github.io/scholia-site/
- Hosting: GitHub Pages from `main` / root. `CNAME` + `.nojekyll` included.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Landing (hero, value props, demo videos, how it works, pricing, FAQ, trust) |
| `features.html` | Product features |
| `pricing.html` | Plans + university seats |
| `privacy.html` / `terms.html` | Legal drafts (Canadian company; marked for legal review) |
| `signup.html` | Create free account |
| `verify.html` | 6-digit code **and** verification-link callback |
| `login.html` / `reset.html` | Log in / password reset |
| `launcher.html` | Account + downloads (Windows/Mac, checksums) |
| `videos.json` | Demo video manifest (`/media/` or YouTube). Empty hero/gallery hides the home video section. |
| `releases.json` | Committed installer release list used by the Download Launcher |
| `site-config.js` | Canonical contact email (`window.ScholiaConfig.contactEmail`) |

## Auth

Neon Auth (Managed Better Auth), project `scholia-web` (`small-brook-82372252`). Email + password with required verification. Custom SMTP sender: **Scholia** `<marco.poloni@investmentsbymp.com>`.

- **Links:** primary verification emails use links when `email_verification_method` is `link`. Callback page: `auth-callback.html`.
- **Codes:** `verify.html` still accepts 6-digit OTP via the email-otp API; signup also best-effort requests a code.

Trusted origins: `https://almp.investmentsbymp.com`, `https://marcopolow17.github.io`. Only the public auth URL is in the code — no secrets.

### Callback URLs (add as trusted domains / redirect URIs)

Primary (custom domain):

- `https://almp.investmentsbymp.com/auth-callback.html`

GitHub Pages fallback:

- `https://marcopolow17.github.io/scholia-site/auth-callback.html`

Also keep the site origins trusted:

- `https://almp.investmentsbymp.com`
- `https://marcopolow17.github.io`

## Videos

Edit `videos.json`. When the hero and gallery have no `src` or YouTube URL, the home video section and “Watch overview” stay hidden. Self-host under `media/` (keep each file under ~25 MB) or set a YouTube URL.

## Downloads

`launcher.js` reads the committed `releases.json` and picks the newest release that contains installers (`.exe`/`.msi`/`.dmg`). The GitHub Releases API is only a fallback. SHA-256 comes from the asset `digest`, a `<file>.sha256` asset, or a SHA256SUMS file. Update `releases.json` when a new installer release is published.

## Local preview & tests

```bash
python3 -m http.server 8080
npx playwright test
```

Screenshots from Playwright land in `screenshots/`.
