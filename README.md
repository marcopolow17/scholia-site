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
| `videos.json` | Demo video manifest (`/media/` or YouTube) |

## Auth

Neon Auth (Managed Better Auth), project `scholia-web` (`small-brook-82372252`). Email + password with required verification.

- **Current:** OTP codes (`email_verification_method: otp`) — works with shared or custom SMTP.
- **Links:** when you add a custom SMTP sender, you can switch the branch to `email_verification_method: link`. The site already handles link callbacks on `verify.html` (`?token=`, `?via=link`, `?error=`).

Trusted origins today: `https://almp.investmentsbymp.com`, `https://marcopolow17.github.io`. Only the public auth URL is in the code — no secrets.

### Configure for verification links

1. Add custom SMTP in Neon Auth (Console → project → Auth → email provider).
2. Optionally set `email_verification_method` to `link` (OTP and link are mutually exclusive per Neon branch).
3. Ensure trusted origins / redirect domains include:
   - `https://almp.investmentsbymp.com`
   - `https://marcopolow17.github.io`
4. Use callback URL: `https://almp.investmentsbymp.com/verify.html?via=link` (or the GitHub Pages equivalent under `/scholia-site/`).

## Videos

Edit `videos.json`. Empty `src` / `youtube` shows a “Coming soon” poster. Self-host under `media/` (keep each file under ~25 MB) or set a YouTube URL.

## Downloads

`launcher.js` reads the newest published release of this repo via the GitHub Releases API and picks `.exe`/`.msi` (Windows) and `.dmg` (macOS) assets. SHA-256 comes from the asset `digest`, a `<file>.sha256` asset, or a SHA256SUMS file.

## Local preview & tests

```bash
python3 -m http.server 8080
npx playwright test
```

Screenshots from Playwright land in `screenshots/`.
