#!/usr/bin/env bash
# Sets up this Mac to deploy every push to main: a clone to build from, the LaunchAgent that deploys, and the GitHub
# webhook that triggers it. Safe to run again. Needs gh logged in with admin rights on the repository.
# Turn off with: scripts/setup-auto-deploy.sh --stop (the webhook stays; delete it in the repository's settings)
set -euo pipefail

REPO_NAME="hy1116/valley-log"
HOOK_URL="https://valleylog.hypepia.com/api/deploy-hook"
LABEL="com.valleylog.deploy"
APP_DIR="$HOME/Library/Application Support/valley-log"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/valley-log-deploy.log"
DOMAIN="gui/$(id -u)"
HERE="$(cd "$(dirname "$0")" && pwd)"

if [[ "${1:-}" == "--stop" ]]; then
  rm -f "$PLIST"
  launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null && echo "Stopped $LABEL" || echo "$LABEL is not running"
  exit 0
fi

mkdir -p "$APP_DIR"
[[ -d "$APP_DIR/repo/.git" ]] || git clone -q "https://github.com/$REPO_NAME.git" "$APP_DIR/repo"
install -m 755 "$HERE/auto-deploy.sh" "$APP_DIR/auto-deploy.sh"
[[ -s "$APP_DIR/webhook-secret" ]] || (umask 077 && openssl rand -hex 32 > "$APP_DIR/webhook-secret")
[[ -e "$APP_DIR/deploy-requested" ]] || touch "$APP_DIR/deploy-requested"

cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>Label</key>
    <string>$LABEL</string>
    <key>ProgramArguments</key>
    <array>
      <string>/bin/bash</string>
      <string>$APP_DIR/auto-deploy.sh</string>
    </array>
    <key>EnvironmentVariables</key>
    <dict>
      <key>PATH</key>
      <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    </dict>
    <key>WatchPaths</key>
    <array>
      <string>$APP_DIR/deploy-requested</string>
    </array>
    <key>StartInterval</key>
    <integer>600</integer>
    <key>RunAtLoad</key>
    <true/>
    <key>StandardOutPath</key>
    <string>$LOG</string>
    <key>StandardErrorPath</key>
    <string>$LOG</string>
  </dict>
</plist>
PLIST

launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
for _ in $(seq 1 20); do
  launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1 || break
  sleep 0.5
done
launchctl bootstrap "$DOMAIN" "$PLIST"

if [[ -z "$(gh api "repos/$REPO_NAME/hooks" --jq ".[] | select(.config.url == \"$HOOK_URL\") | .id")" ]]; then
  # The secret goes in on stdin, not as an argument other processes could see.
  printf '{"name":"web","active":true,"events":["push"],"config":{"url":"%s","content_type":"json","secret":"%s"}}' \
    "$HOOK_URL" "$(cat "$APP_DIR/webhook-secret")" |
    gh api "repos/$REPO_NAME/hooks" --input - --silent
  echo "Created the GitHub webhook"
fi
echo "Pushes to main deploy automatically. Log: $LOG"
