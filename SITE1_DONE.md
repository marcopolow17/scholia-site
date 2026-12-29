# SITE-1 complete

## Files changed
- `releases.json` (new)
- `launcher.js` (rewrite)
- `launcher.html` (download/install UI, arch label, checksum commands, SITE-3 account hooks)
- `auth.js` (SEC-11 session cookie detection after login only)
- `tests/launcher-release.spec.js` (new)
- `SITE1_DONE.md` (this summary)

## IDs done
- **DEMO-05 / DEMO-06**: Committed `releases.json` is preferred; GitHub Releases API is fallback. `pickRelease` chooses the newest non-draft release that has at least one `.exe` / `.msi` / `.dmg` installer, so newer `packs-v1` is skipped in favor of `v1.0.0-demo`.
- **DEMO-07**: `#mac-arch` updates from the selected dmg. Universal → “Universal (Apple silicon & Intel) · macOS 12 or later”. aarch64/arm64 → “Apple silicon · macOS 12 or later”. Prefers a universal dmg, else aarch64.
- **DEMO-08**: macOS 15+ steps say System Settings → Privacy & Security → Open Anyway. `#win-hash-cmd` and `#mac-hash-cmd` use the selected release’s real asset names.
- **SEC-11**: After verified `/sign-in/email` success, `confirmSessionAfterLogin()` calls `getSession()`. If the session cookie is missing, an error alert explains cross-site cookies and Chrome/Firefox/Edge, and the login page does not redirect.

## SITE-3 hooks (not implemented here)
Hidden `#account-section`, `#account-actions`, and `#account-alert` on `launcher.html`. Password length, signup wording, `signOutAll`, and `deleteUser` were left for SITE-3.

## Tests
Playwright `tests/launcher-release.spec.js`: signed-in launcher with `releases.json` fixture (packs-v1 newer than installers) enables both download buttons; universal dmg labeling; GitHub API fallback; SEC-11 missing-cookie stay-on-login and present-session redirect.
