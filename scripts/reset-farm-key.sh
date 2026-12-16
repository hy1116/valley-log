#!/usr/bin/env bash
# 지금 열쇠 없이 농장 열쇠를 새로 만든다. 열쇠를 잃어버렸거나 다른 사람이 바꿔 버린 주인을 위한 것이다.
# 주인이 요청한 것인지 먼저 확인한다: scripts/access-log.sh 50 <농장 id>로 농장이 동기화한 곳을 볼 수 있다.
# 사용법: scripts/reset-farm-key.sh <농장 id>
set -euo pipefail

FARM="${1:-}"
if ! [[ "$FARM" =~ ^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$ ]]; then
  echo "Usage: scripts/reset-farm-key.sh <farm id>" >&2
  exit 1
fi

# IngestTokens와 같은 방식: 무작위 32바이트이고, 그중 SHA-256만 저장한다.
KEY="vl_$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n')"
HASH="$(printf %s "$KEY" | shasum -a 256 | cut -d' ' -f1)"

CHANGED="$(docker run --rm --network host -e PGPASSWORD="${DB_PASSWORD:-password}" postgres:17 \
  psql -h localhost -U "${DB_USERNAME:-postgres}" -d "${DB_NAME:-valleylog}" -v ON_ERROR_STOP=1 -qAt -c "
    WITH changed AS (UPDATE farms SET ingest_token_hash = '$HASH' WHERE id = '$FARM' RETURNING id),
         owners AS (DELETE FROM guestbook_owners WHERE farm_id = '$FARM'),
         logged AS (INSERT INTO access_log (at, kind, farm_id, client) SELECT now(), 'KEY_REPLACED', id, 'operator' FROM changed)
    SELECT count(*) FROM changed")"
if [[ "$CHANGED" != 1 ]]; then
  echo "No farm has the id $FARM." >&2
  exit 1
fi
echo "New key (shown only now): $KEY"
echo "It goes into IngestToken in Mods/ValleyLog/config.json. The old key no longer works."
