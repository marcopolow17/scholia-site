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

- **Codes:** `email_verification_method` is `otp`. Sign-up sends **one** 6-digit code (Neon `send_verification_email_on_sign_up`). The site does not also call OTP or link APIs on create.
- **Verify page:** `verify.html` accepts the code; “send a new code” is opt-in only.
- **Callback:** `auth-callback.html` remains for any legacy verification links.
- **Account deletion:** Managed Neon Auth does not support self-serve `POST /delete-user` (returns 404). The launcher offers an email-to-delete path instead.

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

The Download Launcher reads the committed `releases.json` first (GitHub Releases API is only a fallback). **Windows 1.0.3 is published** as a public prerelease; macOS is still coming soon. For any platform that is not ready, leave that asset’s `browser_download_url` empty, `size` at `0`, and `digest` empty — the page shows a disabled “Coming soon / build in progress” state and will not link to 404s.

### When the GitHub release is published

Edit **only** `releases.json`. For each Windows (`.exe` or `.msi`) and macOS (`.dmg`) file, fill in all three fields:

1. `browser_download_url` — the real HTTPS download URL from the GitHub release  
2. `size` — file size in bytes (must be greater than 0)  
3. `digest` — `sha256:` plus the 64-character hex checksum (preferred), **or** add a sibling `<file>.sha256` / `SHA256SUMS.txt` asset the launcher can fetch  

Also set `published_at` (ISO timestamp) and update `body` / `updatedAt`. The launcher enables a download button only when URL, size, and SHA-256 are all present; anything incomplete stays “Coming soon”.

### Publishing the Windows 1.0.3 demo

On `prep/demo-v1.0.3-download`, run:

```bash
./publish-release.sh /path/to/Scholia_1.0.3_x64-setup.exe
```

This makes the installer **publicly downloadable** as a prerelease of `marcopolow17/scholia-site`, updates and pushes the preparation branch, and opens a pull request. It does not merge. Run it only when the final installer is approved. Add `--local-only` before the file path to update only the local `releases.json`.

## Local preview & tests

```bash
npm ci
npm run serve          # http://127.0.0.1:8080
npm test               # Playwright (desktop, mobile, webkit)
```

QA inventory and branch matrix: [`docs/QA_MATRIX.md`](docs/QA_MATRIX.md).

Live read-only smoke (do not create production accounts):

```bash
PLAYWRIGHT_BASE_URL=https://almp.investmentsbymp.com npx playwright test tests/live-smoke.spec.js --project=desktop
```

Screenshots from Playwright land in `screenshots/`.
