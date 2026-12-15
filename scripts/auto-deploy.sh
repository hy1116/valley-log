#!/usr/bin/env bash
# Deploys origin/main from a clone of its own if it is new. Run by the LaunchAgent com.valleylog.deploy when GitHub's
# push webhook asks for it, and every 10 minutes in case a webhook was missed (e.g. while the Mac slept).
# Installed by scripts/setup-auto-deploy.sh, which copies this file: run that again after changing it.
set -euo pipefail

APP_DIR="$HOME/Library/Application Support/valley-log"
CLONE="$APP_DIR/repo"
REQUESTED="$APP_DIR/deploy-requested"
TRIED="$APP_DIR/deploy-tried"

while true; do
  git -C "$CLONE" fetch -q origin main
  head="$(git -C "$CLONE" rev-parse FETCH_HEAD)"
  # A commit is tried once, so a broken one is not rebuilt every 10 minutes; a new webhook delivery retries it.
  if [[ "$head" == "$(cat "$TRIED" 2>/dev/null || true)" && ! "$REQUESTED" -nt "$TRIED" ]]; then
    exit 0
  fi
  echo "$head" > "$TRIED"

  echo "$(date '+%F %T') deploying $head"
  git -C "$CLONE" reset -q --hard "$head"
  if "$CLONE/scripts/deploy-local.sh" --no-pull; then
    echo "$(date '+%F %T') deployed $head"
  else
    echo "$(date '+%F %T') FAILED to deploy $head"
  fi
  # Go round again: there may have been another push meanwhile.
done
