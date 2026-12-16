#!/usr/bin/env bash
# Shows the newest feedback sent from the site. Usage: scripts/feedback.sh [count, default 20]
set -euo pipefail

COUNT="${1:-20}"
if ! [[ "$COUNT" =~ ^[0-9]+$ ]]; then
  echo "Usage: scripts/feedback.sh [count]" >&2
  exit 1
fi

# psql from Docker, as there may be none installed. It prints control characters escaped, so messages are safe to show.
docker run --rm --network host -e PGPASSWORD="${DB_PASSWORD:-password}" postgres:17 \
  psql -h localhost -U "${DB_USERNAME:-postgres}" -d valleylog -P pager=off -x -c "
    SELECT to_char(created_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') AS \"받은 때\",
           CASE category WHEN 'bug' THEN '버그' WHEN 'idea' THEN '제안' ELSE '기타' END AS \"분류\",
           body AS \"내용\", contact AS \"이메일\", page AS \"화면\"
    FROM feedback ORDER BY created_at DESC LIMIT $COUNT"
