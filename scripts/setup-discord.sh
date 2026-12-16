#!/usr/bin/env bash
# Sends newly linked farms to a Discord channel. Copy the channel's webhook address (Edit Channel > Integrations >
# Webhooks > Copy Webhook URL), then run this: it takes the address from the clipboard, sends a test message and keeps
# the address outside the repository. The running app uses it right away. Stop with: scripts/setup-discord.sh --off
set -euo pipefail

FILE="$HOME/Library/Application Support/valley-log/discord-webhook"

if [[ "${1:-}" == "--off" ]]; then
  rm -f "$FILE"
  echo "디스코드 알림을 껐어요."
  exit 0
fi

URL="$(pbpaste | tr -d '[:space:]')"
if ! [[ "$URL" =~ ^https://([a-z]+\.)?discord(app)?\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$ ]]; then
  echo "클립보드에 디스코드 웹훅 주소가 없어요. 채널 편집 > 연동 > 웹후크에서 URL을 복사한 뒤 다시 실행하세요." >&2
  exit 1
fi

# The address goes through stdin, so it does not show in the process list.
STATUS="$(printf 'url = "%s"\n' "$URL" | curl -s -o /dev/null -w '%{http_code}' --max-time 15 -K - \
  -H 'Content-Type: application/json' -d '{"content":"✅ Valley Log 알림이 연결됐어요. 새 농장이 연동되면 여기로 알려 드려요."}' || true)"
if [[ "$STATUS" != 2* ]]; then
  echo "디스코드가 테스트 메시지를 받지 않았어요 (응답 $STATUS). 웹훅이 지워지지 않았는지 확인하세요." >&2
  exit 1
fi

mkdir -p "$(dirname "$FILE")"
(umask 077 && printf '%s\n' "$URL" > "$FILE")
chmod 600 "$FILE"
echo "연결했어요. 디스코드 채널에 테스트 메시지가 왔는지 확인하세요."
