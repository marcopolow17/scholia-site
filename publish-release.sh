#!/usr/bin/env bash
# Usage: /workspace/site-prep/publish-release.sh [--local-only] <exe-path>
#
# RUNNING THIS WITHOUT --local-only MAKES THE INSTALLER PUBLICLY DOWNLOADABLE.
# It never merges anything and never pushes to main.
set -euo pipefail

REPO='marcopolow17/scholia-site'
BRANCH='prep/demo-v1.0.1-download'
TAG='demo-v1.0.1'
ASSET='Scholia_1.0.1_x64-setup.exe'
URL="https://github.com/$REPO/releases/download/$TAG/$ASSET"

die() { printf 'Error: %s\n' "$*" >&2; exit 1; }
usage() {
  cat <<'EOF'
Usage: publish-release.sh [--local-only] <path/to/Scholia_1.0.1_x64-setup.exe>

  <exe-path>    Publish the installer as a PUBLIC prerelease on marcopolow17/scholia-site,
                update, commit and push prep/demo-v1.0.1-download, and open a pull request.
                Does not merge.
  --local-only  Only fill in size and SHA-256 in this checkout's releases.json.
                Does not create a release, commit, push or open a pull request.
EOF
}

LOCAL_ONLY=0
if [[ $# -eq 1 && ( "$1" == -h || "$1" == --help ) ]]; then usage; exit 0; fi
if [[ $# -gt 0 && "$1" == --local-only ]]; then LOCAL_ONLY=1; shift; fi
if [[ $# -ne 1 || "$1" == --* ]]; then usage >&2; exit 2; fi

INPUT="$1"
[[ -f "$INPUT" && -r "$INPUT" ]] || die "Installer not found or not readable: $INPUT"
INPUT="$(realpath -- "$INPUT")"
ROOT="$(cd -- "$(dirname -- "$BASH_SOURCE")" && pwd -P)"
cd -- "$ROOT"

TMP="$(mktemp -d)"
trap 'rm -rf -- "$TMP"' EXIT

if [[ "$LOCAL_ONLY" -eq 0 ]]; then
  for cmd in git gh jq flock python3; do command -v "$cmd" >/dev/null || die "Missing command: $cmd"; done
  [[ "$(git rev-parse --show-toplevel 2>/dev/null)" == "$ROOT" ]] || die "Script directory is not a git checkout."
  exec 9>"$(git rev-parse --git-path publish-release.lock)"
  flock -n 9 || die "Another publish-release.sh run is already active."

  [[ "$(git branch --show-current)" == "$BRANCH" ]] || die "Switch to branch $BRANCH first."
  for remote in "$(git remote get-url origin)" "$(git remote get-url --push origin)"; do
    case "$remote" in
      "https://github.com/$REPO"|"https://github.com/$REPO.git"|"git@github.com:$REPO.git"|"ssh://git@github.com/$REPO.git") ;;
      *) die "origin does not point to $REPO." ;;
    esac
  done

  while IFS= read -r change; do
    [[ -z "$change" ]] && continue
    if [[ "$(printf '%s' "$change" | cut -c4-)" != releases.json ]]; then
      die "Uncommitted change: $change. Commit or set it aside first."
    fi
  done < <(git -c core.quotepath=off status --porcelain --untracked-files=all)

  [[ "$(basename -- "$INPUT")" == "$ASSET" ]] || die "Expected the final installer named $ASSET."
fi

cp -- "$INPUT" "$TMP/$ASSET"

# Validate and prepare new metadata before changing the checkout.
python3 - "$ROOT/releases.json" "$TMP/$ASSET" "$TMP/releases.json" "$LOCAL_ONLY" "$TAG" "$ASSET" "$URL" <<'PY'
import hashlib, json, pathlib, re, sys

manifest, exe, output, local, tag, name, url = sys.argv[1:]
exe_path = pathlib.Path(exe)

def fail(msg):
    sys.exit("Error: " + msg)

size = exe_path.stat().st_size
if size <= 0:
    fail("The installer is empty.")
if size >= 2 * 1024**3:
    fail("GitHub release assets must be smaller than 2 GiB.")

h = hashlib.sha256()
with exe_path.open("rb") as f:
    for chunk in iter(lambda: f.read(1024 * 1024), b""):
        h.update(chunk)
sha = h.hexdigest()

if local != "1":
    with exe_path.open("rb") as f:
        header = f.read(64)
        if len(header) < 64 or header[:2] != b"MZ":
            fail("The file is not a Windows executable.")
        f.seek(int.from_bytes(header[60:64], "little"))
        if f.read(4) != b"PE\0\0":
            fail("The file is not a Windows executable.")

original = pathlib.Path(manifest).read_text(encoding="utf-8")
doc = json.loads(original)
releases = [r for r in doc.get("releases", []) if r.get("tag_name") == tag]
if len(releases) != 1:
    fail("Expected exactly one release " + tag + " in releases.json.")
assets = [a for a in releases[0].get("assets", []) if a.get("name") == name]
if len(assets) != 1:
    fail("Expected exactly one asset " + name + " in releases.json.")
a = assets[0]
if a.get("browser_download_url") != url:
    fail("The download URL in releases.json is not the expected public Scholia website URL.")
if a.get("size") not in ("{{SIZE}}", size):
    fail("releases.json already records a different file size. Refusing to replace it.")
if a.get("digest") not in ("{{SHA256}}", "sha256:{{SHA256}}", "sha256:" + sha):
    fail("releases.json already records a different checksum. Refusing to replace it.")

a["size"] = size
a["digest"] = "sha256:" + sha
rendered = json.dumps(doc, indent=2, ensure_ascii=False) + "\n"
if re.search(r"\{\{[A-Z0-9_]+\}\}", rendered):
    fail("releases.json still contains unfilled placeholders.")
if json.loads(original) == doc:
    rendered = original
pathlib.Path(output).write_text(rendered, encoding="utf-8")
pathlib.Path(output).with_name("hash.txt").write_text(str(size) + "\n" + sha + "\n", encoding="utf-8")
PY

SIZE="$(sed -n '1p' "$TMP/hash.txt")"
SHA="$(sed -n '2p' "$TMP/hash.txt")"

save_manifest() {
  if ! cmp -s -- "$TMP/releases.json" "$ROOT/releases.json"; then
    cp -- "$TMP/releases.json" "$ROOT/.releases.json.tmp"
    mv -f -- "$ROOT/.releases.json.tmp" "$ROOT/releases.json"
  fi
}

if [[ "$LOCAL_ONLY" -eq 1 ]]; then
  save_manifest
  printf 'Updated releases.json locally only.\nSize: %s bytes\nSHA-256: %s\n' "$SIZE" "$SHA"
  exit 0
fi

# Complete remote checks before making anything public.
[[ "$(gh api "repos/$REPO" --jq '.visibility')" == public ]] || die "$REPO is not public."
git fetch --quiet origin
if git show-ref --verify --quiet "refs/remotes/origin/$BRANCH"; then
  git merge-base --is-ancestor "origin/$BRANCH" HEAD || die "The remote branch has newer changes. Update $BRANCH first."
fi

if ! git config --get user.name >/dev/null 2>&1; then git config user.name marcopolow17; fi
if ! git config --get user.email >/dev/null 2>&1; then
  GH_ID="$(gh api user --jq .id)"
  GH_LOGIN="$(gh api user --jq .login)"
  GH_USER="$GH_ID+$GH_LOGIN@users.noreply.github.com"
  git config user.email "$GH_USER"
fi

find_release() {
  gh api --paginate "repos/$REPO/releases?per_page=100" --jq '.[]' > "$TMP/all-releases.jsonl" || return 1
  jq -s -c --arg tag "$TAG" '[.[] | select(.tag_name == $tag)]' "$TMP/all-releases.jsonl" > "$TMP/matching.json" || return 1
  if [[ "$(jq 'length' "$TMP/matching.json")" -gt 1 ]]; then
    echo "Error: multiple releases found for $TAG." >&2
    return 1
  fi
  jq -c '.[0] // empty' "$TMP/matching.json"
}

# Prints missing or present; stops if an existing asset differs.
check_asset() {
  local release="$1" asset digest
  asset="$(jq -c --arg name "$ASSET" '[.assets[] | select(.name == $name)] | .[0] // empty' <<< "$release")" || return 1
  if [[ -z "$asset" ]]; then echo missing; return 0; fi
  if [[ "$(jq -r '.state' <<< "$asset")" != uploaded ]]; then
    echo "Error: existing $ASSET upload is incomplete. Inspect it on GitHub before retrying." >&2
    return 1
  fi
  if [[ "$(jq -r '.size' <<< "$asset")" != "$SIZE" ]]; then
    echo "Error: the existing GitHub release has a different installer size. Not overwriting it." >&2
    return 1
  fi
  digest="$(jq -r '.digest // empty' <<< "$asset")" || return 1
  if [[ -z "$digest" ]]; then
    rm -rf -- "$TMP/existing"
    mkdir -p -- "$TMP/existing"
    gh release download "$TAG" --repo "$REPO" --pattern "$ASSET" --dir "$TMP/existing" || return 1
    digest="sha256:$(sha256sum -- "$TMP/existing/$ASSET" | cut -d' ' -f1)"
  fi
  if [[ "$digest" != "sha256:$SHA" ]]; then
    echo "Error: the existing GitHub release has a different installer checksum. Not overwriting it." >&2
    return 1
  fi
  echo present
}

RELEASE="$(find_release)" || exit 1
if [[ -n "$RELEASE" ]]; then
  [[ "$(jq -r '.prerelease' <<< "$RELEASE")" == true ]] || die "Existing release $TAG is not a prerelease."
  ASSET_STATE="$(check_asset "$RELEASE")" || exit 1
else
  ASSET_STATE=missing
  NOTES="Scholia 1.0.1 demo for 64-bit Windows 10 and Windows 11 (x64).

The installer is currently unsigned. If Windows SmartScreen shows \"Windows protected your PC\", click **More info**, then **Run anyway**.

To check the download, open PowerShell in your Downloads folder and run:
    Get-FileHash .\\$ASSET

SHA-256: $SHA

The Mac version is coming soon.

Release date: 2026-12-30"
  # Keep the release private until the installer has uploaded and been verified.
  gh release create "$TAG" --repo "$REPO" --prerelease --latest=false --draft \
    --title "Scholia 1.0.1 demo" --notes "$NOTES"
fi

if [[ "$ASSET_STATE" == missing ]]; then
  gh release upload "$TAG" "$TMP/$ASSET" --repo "$REPO"
fi

RELEASE="$(find_release)" || exit 1
[[ -n "$RELEASE" ]] || die "Could not read release $TAG."
[[ "$(check_asset "$RELEASE")" == present ]] || die "Could not verify the uploaded installer."

if [[ "$(jq -r '.draft' <<< "$RELEASE")" == true ]]; then
  gh release edit "$TAG" --repo "$REPO" --draft=false --prerelease=true --latest=false
fi

RELEASE="$(find_release)" || exit 1
[[ "$(jq -r --arg name "$ASSET" --arg url "$URL" \
  '(.draft == false and .prerelease == true and any(.assets[]; .name == $name and .browser_download_url == $url and .state == "uploaded"))' \
  <<< "$RELEASE")" == true ]] || die "The public prerelease or its download URL could not be verified."

save_manifest
git add -- releases.json
if ! git diff --cached --quiet -- releases.json; then
  git commit --only -m "Add Scholia 1.0.1 Windows installer size and checksum" -- releases.json
fi
git push origin "HEAD:refs/heads/$BRANCH"

PR_URL="$(gh pr list --repo "$REPO" --state open --head "$BRANCH" --base main --json url --jq '.[0].url // empty')"
if [[ -z "$PR_URL" ]]; then
  PR_URL="$(gh pr create --repo "$REPO" --base main --head "$BRANCH" \
    --title "Publish Scholia 1.0.1 Windows demo download" \
    --body "Adds the Windows x64 installer for demo 1.0.1, hosted as a prerelease on this public website repository.

- Size: $SIZE bytes
- SHA-256: $SHA
- Download: $URL

Merging this pull request makes the download appear on the live website.")"
fi

printf '\nDownload: %s\nPull request (not merged): %s\n' "$URL" "$PR_URL"
