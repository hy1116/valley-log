#!/usr/bin/env bash
# 사이트에서 보낸 피드백을 보여 준다.
# 사용법: scripts/feedback.sh [개수, 기본 20]   최신순
#         scripts/feedback.sh <피드백 id>       하나만. 앞 8자리 이상이면 된다. 이메일은 있는지만 보여 준다.
set -euo pipefail

ARG="${1:-20}"
EMAIL="contact"
if [[ "$ARG" =~ ^[0-9a-fA-F]{8}[0-9a-fA-F-]{0,28}$ ]]; then
  WHERE="WHERE id::text LIKE lower('$ARG') || '%'"
  EMAIL="CASE WHEN contact IS NULL THEN '없음' ELSE '있음' END"
  COUNT=2
elif [[ "$ARG" =~ ^[0-9]{1,7}$ ]]; then
  WHERE=""
  COUNT="$ARG"
else
  echo "Usage: scripts/feedback.sh [count | feedback id]" >&2
  exit 1
fi

# psql이 설치되어 있지 않을 수 있어서 Docker의 것을 쓴다. 제어 문자를 이스케이프해서 출력하니 메시지를 그대로 보여 줘도 안전하다.
docker run --rm --network host -e PGPASSWORD="${DB_PASSWORD:-password}" postgres:17 \
  psql -h localhost -U "${DB_USERNAME:-postgres}" -d valleylog -P pager=off -x -c "
    SELECT id AS \"ID\", to_char(created_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') AS \"받은 때\",
           CASE category WHEN 'bug' THEN '버그' WHEN 'idea' THEN '제안' ELSE '기타' END AS \"분류\",
           body AS \"내용\", $EMAIL AS \"이메일\", page AS \"화면\", reply AS \"답변\"
    FROM feedback $WHERE ORDER BY created_at DESC LIMIT $COUNT"
