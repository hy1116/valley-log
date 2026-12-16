#!/usr/bin/env bash
# Shows who changed what in the last 30 days, newest first.
# Usage: scripts/access-log.sh [count, default 50] [farm id]
set -euo pipefail

COUNT="${1:-50}"
FARM="${2:-}"
if ! [[ "$COUNT" =~ ^[0-9]+$ ]] || ! [[ "$FARM" =~ ^([0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})?$ ]]; then
  echo "Usage: scripts/access-log.sh [count] [farm id]" >&2
  exit 1
fi

docker run --rm --network host -e PGPASSWORD="${DB_PASSWORD:-password}" postgres:17 \
  psql -h localhost -U "${DB_USERNAME:-postgres}" -d valleylog -P pager=off -c "
    SELECT to_char(at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD HH24:MI:SS') AS \"때\",
           CASE kind WHEN 'FARM_CREATED' THEN CASE WHEN detail IS NULL THEN '농장 생성' ELSE '농장 생성 · 모드 다운로드' END WHEN 'MOD_DOWNLOADED' THEN '모드 다운로드'
                WHEN 'KEY_REPLACED' THEN '열쇠 교체' WHEN 'FARM_DELETED' THEN '농장 삭제' WHEN 'SAVE_UPLOADED' THEN '세이브 업로드'
                WHEN 'SYNC_ADDRESS' THEN CASE WHEN detail IS NULL THEN '첫 동기화' ELSE '동기화 IP 바뀜' END
                WHEN 'KEY_REJECTED' THEN '잘못된 열쇠' WHEN 'RATE_LIMITED' THEN '횟수 제한'
                WHEN 'COMMENT_CREATED' THEN '댓글 작성' WHEN 'COMMENT_DELETED' THEN '댓글 삭제'
                WHEN 'GUIDE_CREATED' THEN '공략 작성' WHEN 'GUIDE_UPDATED' THEN '공략 수정'
                WHEN 'GUIDE_DELETED' THEN '공략 삭제' WHEN 'GUESTBOOK_CREATED' THEN '방명록 작성'
                WHEN 'GUESTBOOK_DELETED' THEN '방명록 삭제' WHEN 'GUESTBOOK_CHANGED' THEN '방명록 열기·닫기' ELSE kind END AS \"일\",
           client AS \"IP\", farm_id AS \"농장\",
           CASE WHEN kind = 'SYNC_ADDRESS' AND detail IS NOT NULL THEN '이전: ' || detail ELSE detail END AS \"내용\"
    FROM access_log ${FARM:+WHERE farm_id = '$FARM'} ORDER BY id DESC LIMIT $COUNT"
