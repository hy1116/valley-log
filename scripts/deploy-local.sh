#!/usr/bin/env bash
# Builds Valley Log and runs it as a macOS LaunchAgent: starts at login and restarts if it crashes.
# Pulls the latest main first (fast-forward only); skip that with --no-pull. Stop with: scripts/deploy-local.sh --stop
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
LABEL="com.valleylog.app"
APP_DIR="$HOME/Library/Application Support/valley-log"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG_DIR="$HOME/Library/Logs"
PORT="${PORT:-18080}"
DOMAIN="gui/$(id -u)"

if [[ "${1:-}" == "--stop" ]]; then
  launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null && echo "Stopped $LABEL" || echo "$LABEL is not running"
  exit 0
fi

# One deploy at a time: a push can start one (scripts/auto-deploy.sh) while another runs. The second waits.
if [[ -z "${VALLEYLOG_DEPLOY_LOCKED:-}" ]]; then
  mkdir -p "$APP_DIR"
  VALLEYLOG_DEPLOY_LOCKED=1 exec lockf -k "$APP_DIR/deploy.lock" "$REPO/scripts/deploy-local.sh" "$@"
fi

find_java21() {
  local candidate
  for candidate in "${JAVA21_HOME:-}" "$(/usr/libexec/java_home -v 21 2>/dev/null || true)" "$HOME"/.gradle/jdks/*21*/*/Contents/Home "$HOME"/.gradle/jdks/*21*; do
    if [[ -n "$candidate" && -x "$candidate/bin/java" ]] && "$candidate/bin/java" -version 2>&1 | grep -q 'version "21'; then
      echo "$candidate/bin/java"
      return
    fi
  done
  echo "Java 21 not found (set JAVA21_HOME)" >&2
  exit 1
}

if [[ "${1:-}" != "--no-pull" ]]; then
  echo "Pulling..."
  before="$(git -C "$REPO" rev-parse HEAD)"
  git -C "$REPO" pull --ff-only
  # The pull may have changed this script: run the new version instead of the copy bash already has open.
  if [[ "$(git -C "$REPO" rev-parse HEAD)" != "$before" ]]; then
    exec "$REPO/scripts/deploy-local.sh" --no-pull
  fi
fi

JAVA="$(find_java21)"
export JAVA_HOME="${JAVA%/bin/java}"
COMMIT="$(git -C "$REPO" rev-parse --short HEAD)"

echo "Building..."
(cd "$REPO" && ./gradlew bootJar -q)
JAR="$(ls "$REPO"/build/libs/*.jar | grep -v -- '-plain.jar' | head -1)"

# Stop the running app before replacing its jar. bootout is asynchronous: wait until the service is gone,
# otherwise the bootstrap below fails with "Input/output error".
launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
for _ in $(seq 1 40); do
  launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1 || break
  sleep 0.5
done

mkdir -p "$APP_DIR" "$(dirname "$PLIST")"
cp "$JAR" "$APP_DIR/valley-log.jar"

cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>Label</key>
    <string>$LABEL</string>
    <key>ProgramArguments</key>
    <array>
      <string>$JAVA</string>
      <string>-jar</string>
      <string>$APP_DIR/valley-log.jar</string>
      <string>--server.port=$PORT</string>
      <string>--valleylog.mod.dist-dir=$REPO/mod/dist</string>
      <string>--valleylog.deploy.dir=$APP_DIR</string>
      <string>--valleylog.item-images.dir=$APP_DIR/item-images</string>
      <string>--info.commit=$COMMIT</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$APP_DIR</string>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>ThrottleInterval</key>
    <integer>10</integer>
    <key>StandardOutPath</key>
    <string>$LOG_DIR/valley-log.out.log</string>
    <key>StandardErrorPath</key>
    <string>$LOG_DIR/valley-log.err.log</string>
  </dict>
</plist>
PLIST

launchctl bootstrap "$DOMAIN" "$PLIST"

echo -n "Starting on port $PORT"
for _ in $(seq 1 60); do
  if curl -sf "http://localhost:$PORT/actuator/health" >/dev/null; then
    echo " - up. Logs: $LOG_DIR/valley-log.out.log"
    exit 0
  fi
  echo -n "."
  sleep 2
done
echo " - did not become healthy; see $LOG_DIR/valley-log.out.log" >&2
exit 1
