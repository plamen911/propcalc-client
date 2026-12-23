#!/usr/bin/env bash
#
# deploy.sh — Build and deploy the Property Insurance Calculator frontend
# to Cloudflare Pages (project: propcalc → https://propcalc-dy7.pages.dev/).
#
# This project uses a Cloudflare Pages "Direct Upload" project (NO Git
# integration), so a `git push` does NOT deploy anything. Deployment is
# manual: build locally, then upload dist/ with Wrangler. This script does
# both steps.
#
# Usage:
#   ./deploy.sh                 # test + build + deploy
#   ./deploy.sh --dry-run       # test + build only; publishes nothing
#   ./deploy.sh --skip-build    # deploy the existing dist/ without rebuilding
#
# Auth: Wrangler needs credentials. Either run `npx wrangler login` once
# (interactive, cached), or export CLOUDFLARE_API_TOKEN before running.

set -euo pipefail

PROJECT_NAME="propcalc"
BUILD_DIR="dist"
SKIP_BUILD="false"
DRY_RUN="false"
SITE="https://propcalc-dy7.pages.dev"
MAIN="https://daike.eu/imushtestvo"   # what clients open; daike-router takes the files from SITE

# --- parse args ---------------------------------------------------------
for arg in "$@"; do
  case "$arg" in
    --skip-build) SKIP_BUILD="true" ;;
    --dry-run) DRY_RUN="true" ;;
    -h|--help)
      cat <<'EOF'
deploy.sh — Build and deploy the frontend to Cloudflare Pages (project: propcalc).

Usage:
  ./deploy.sh                 test + build + deploy
  ./deploy.sh --dry-run       test + build only; publishes nothing
  ./deploy.sh --skip-build    deploy the existing dist/ without rebuilding
  ./deploy.sh --help          show this help

Auth: run `npx wrangler login` once, or export CLOUDFLARE_API_TOKEN.
See DEPLOYMENT.md for full details.
EOF
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg" >&2
      echo "Usage: ./deploy.sh [--skip-build] [--dry-run]" >&2
      exit 1
      ;;
  esac
done

# Run from the script's own directory so relative paths are stable.
cd "$(dirname "$0")"

# --- pre-flight: publish only what is committed -------------------------
changes="$(git status --porcelain -- src public index.html package.json package-lock.json '*.config.js')"
[[ -z "$changes" ]] || { printf '✘ Commit these first:\n%s\n' "$changes" >&2; exit 1; }

# --- pre-flight: confirm the production API URL is active ---------------
# The API base URL is hardcoded in src/services/api.js (no .env). The build
# bakes it into the bundle, so guard against shipping the local dev URL.
if ! grep -qE "^const API_URL = 'https://propcalc\.zastrahovaite\.com/'" src/services/api.js; then
  echo "⚠️  WARNING: production API_URL is not the active line in src/services/api.js." >&2
  echo "    The deployed site may point at the wrong backend (e.g. localhost)." >&2
  read -r -p "    Continue anyway? [y/N] " reply
  [[ "$reply" =~ ^[Yy]$ ]] || { echo "Aborted."; exit 1; }
fi

# --- build --------------------------------------------------------------
if [[ "$SKIP_BUILD" == "true" ]]; then
  echo "⏭  Skipping build (--skip-build). Deploying existing $BUILD_DIR/."
  [[ -d "$BUILD_DIR" ]] || { echo "✘ $BUILD_DIR/ not found — run without --skip-build." >&2; exit 1; }
else
  echo "🧪 Testing..."
  npm test
  echo "🏗  Building production bundle..."
  npm run build
fi

# The files must load from any folder, because clients open it at daike.eu/imushtestvo/.
grep -qF 'src="./assets/' "$BUILD_DIR/index.html" || { echo "✘ This build would not work at daike.eu/imushtestvo/." >&2; exit 1; }

if [[ "$DRY_RUN" == "true" ]]; then
  echo "✅ Dry run: nothing was published."
  exit 0
fi

# --- deploy -------------------------------------------------------------
# Wrangler auto-detects local git metadata (branch, commit hash, message)
# and attaches it to the deployment — that's why deployments show the real
# commit message in the dashboard even without Git integration.
echo "🚀 Deploying $BUILD_DIR/ to Cloudflare Pages project '$PROJECT_NAME'..."
# --branch=main makes it the live version. Without it, any other git branch gives only a preview.
npx wrangler pages deploy "$BUILD_DIR" --project-name="$PROJECT_NAME" --branch=main

# --- check --------------------------------------------------------------
# The name of the script changes with its content, so it shows which build is live.
script="$(grep -oE 'assets/index-[^"]+\.js' "$BUILD_DIR/index.html")"
serves_build() {
  local attempt
  for attempt in 1 2 3 4 5 6; do
    if [[ "$(curl -sS --fail --max-time 20 "$1/" || true)" == *"$script"* ]]; then
      echo "✅ Live at $1/"
      return 0
    fi
    [[ $attempt -eq 6 ]] || sleep 5
  done
  return 1
}
serves_build "$SITE" || { echo "✘ Published, but $SITE/ does not serve this build yet. Open it in a minute and check." >&2; exit 1; }
serves_build "$MAIN" || { echo "✘ $SITE/ has this build, but $MAIN/ does not show it. See daike-router." >&2; exit 1; }
echo "For up to a minute some visitors may still get the previous build."
