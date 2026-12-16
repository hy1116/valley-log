#!/usr/bin/env bash
# Valley Log를 빌드하고 macOS LaunchAgent로 실행한다. 로그인할 때 시작하고, 죽으면 다시 시작한다.
# 먼저 최신 main을 받는다(fast-forward만). 건너뛰려면 --no-pull. 멈추려면: scripts/deploy-local.sh --stop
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

# 배포는 한 번에 하나만 한다. 하나가 도는 동안 push로 다른 배포(scripts/auto-deploy.sh)가 시작되면 기다린다.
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
  # pull로 이 스크립트가 바뀌었을 수 있다. bash가 이미 연 사본 대신 새 버전을 실행한다.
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

# jar를 바꾸기 전에 실행 중인 앱을 멈춘다. bootout은 비동기라서 서비스가 사라질 때까지 기다린다.
# 기다리지 않으면 아래의 bootstrap이 "Input/output error"로 실패한다.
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
