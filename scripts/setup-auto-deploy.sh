#!/usr/bin/env bash
# 이 Mac이 main에 push될 때마다 배포하도록 설정한다: 빌드할 클론, 배포하는 LaunchAgent, 이를 깨우는 GitHub
# 웹훅. 다시 실행해도 안전하다. 저장소 관리자 권한으로 로그인한 gh가 필요하다.
# 끄려면: scripts/setup-auto-deploy.sh --stop (웹훅은 남으니 저장소 설정에서 지운다)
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
  # 비밀값은 다른 프로세스가 볼 수 있는 인자가 아니라 stdin으로 넣는다.
  printf '{"name":"web","active":true,"events":["push"],"config":{"url":"%s","content_type":"json","secret":"%s"}}' \
    "$HOOK_URL" "$(cat "$APP_DIR/webhook-secret")" |
    gh api "repos/$REPO_NAME/hooks" --input - --silent
  echo "Created the GitHub webhook"
fi
echo "Pushes to main deploy automatically. Log: $LOG"
