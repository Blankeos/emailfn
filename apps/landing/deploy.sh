#!/usr/bin/env bash
# Puts the site on Cloudflare (static files on Workers), always with the "personal" wrangler profile.
#   ./deploy.sh        builds, shows the account, uploads nothing
#   ./deploy.sh --yes  builds and deploys
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

PROFILE=personal
WRANGLER_VERSION=4.177.0

case "${1:-}" in
  "" | --yes) ;;
  *) echo "Usage: ./deploy.sh [--yes]" >&2; exit 2 ;;
esac

# Any of these in the shell would win over the profile and deploy to another account.
unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CLOUDFLARE_EMAIL CLOUDFLARE_ACCOUNT_ID CF_API_TOKEN CF_API_KEY CF_EMAIL CF_ACCOUNT_ID
# The same choice as --profile, for `whoami`, which refuses the flag.
export CLOUDFLARE_AUTH_PROFILE="$PROFILE" WRANGLER_HIDE_BANNER=true
wrangler() { bunx "wrangler@$WRANGLER_VERSION" "$@"; }

who=$(wrangler whoami 2>&1) || true
if ! grep -q "config/$PROFILE\.toml" <<<"$who"; then
  echo "Not signed in to the \"$PROFILE\" profile. Run: bunx wrangler@$WRANGLER_VERSION auth create $PROFILE" >&2
  exit 1
fi
grep '│' <<<"$who"

if [ "${1:-}" = --yes ] && [ -n "$(git status --porcelain)" ]; then
  echo "Commit your changes first, so the site matches a commit." >&2
  exit 1
fi

(cd ../.. && bun install --frozen-lockfile && bun run build)
[ -f dist/client/404.html ] || { echo "The build has no 404.html." >&2; exit 1; }

if [ "${1:-}" = --yes ]; then
  wrangler --profile "$PROFILE" deploy --message "$(git log -1 --format='%h %s')"
else
  wrangler --profile "$PROFILE" deploy --dry-run
  echo "Nothing uploaded. Add --yes to deploy."
fi
