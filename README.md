# Scholia website

Static marketing site, free account sign-up with email verification, and a gated Download Launcher for the Scholia desktop demo.

- Live (custom domain, once DNS is set): https://almp.investmentsbymp.com
- GitHub Pages URL: https://marcopolow17.github.io/scholia-site/
- Hosting: GitHub Pages from `main` / root (same pattern as marcopolow17/garage-sale). `CNAME` + `.nojekyll` included.

## Pages
| File | Purpose |
| --- | --- |
| `index.html` | Landing page |
| `signup.html` | Create free account (email + password) |
| `verify.html` | Enter the 6-digit verification code from the email |
| `login.html` | Log in |
| `reset.html` | Password reset with an emailed code |
| `launcher.html` | Download Launcher (redirects to login when signed out) |

## Auth
Neon Auth (Managed Better Auth), project `scholia-web` (`small-brook-82372252`). Email + password with required email verification by one-time code (verification links need a custom SMTP sender). Trusted origins: https://almp.investmentsbymp.com and https://marcopolow17.github.io. Only the public auth URL is in the code.

## Downloads
`launcher.js` reads the newest published release of this repo via the GitHub Releases API and picks `.exe`/`.msi` (Windows) and `.dmg` (macOS) assets. SHA-256 comes from the asset `digest`, a `<file>.sha256` asset, or a SHA256SUMS file. With no installers it shows "Build in progress — available shortly".

To publish installers:
```
gh release create v1.0.0-demo Scholia-Setup.exe Scholia-Setup.exe.sha256 Scholia.dmg Scholia.dmg.sha256 --repo marcopolow17/scholia-site --title "Scholia v1.0.0 demo"
```
