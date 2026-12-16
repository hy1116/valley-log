#!/usr/bin/env bash
# origin/main이 새로 바뀌었으면 전용 클론에서 배포한다. GitHub의 push 웹훅이 요청할 때와, 웹훅을 놓쳤을 때
# (예: Mac이 잠자는 동안)를 대비해 10분마다 LaunchAgent com.valleylog.deploy가 실행한다.
# scripts/setup-auto-deploy.sh가 이 파일을 복사해 설치하니, 고친 뒤에는 그것을 다시 실행한다.
set -euo pipefail

APP_DIR="$HOME/Library/Application Support/valley-log"
CLONE="$APP_DIR/repo"
REQUESTED="$APP_DIR/deploy-requested"
TRIED="$APP_DIR/deploy-tried"

while true; do
  git -C "$CLONE" fetch -q origin main
  head="$(git -C "$CLONE" rev-parse FETCH_HEAD)"
  # 커밋마다 한 번만 시도해서 고장 난 커밋을 10분마다 다시 빌드하지 않는다. 웹훅이 새로 오면 다시 시도한다.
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
  # 그 사이에 또 push됐을 수 있으니 한 번 더 돈다.
done
