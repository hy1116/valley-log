#!/usr/bin/env bash
# Gives a farm a new key without the current one, for an owner who lost it or whose key was replaced by someone else.
# Make sure it is the owner asking: scripts/access-log.sh 50 <farm id> shows where the farm synced from.
# Usage: scripts/reset-farm-key.sh <farm id>
set -euo pipefail

FARM="${1:-}"
if ! [[ "$FARM" =~ ^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$ ]]; then
  echo "Usage: scripts/reset-farm-key.sh <farm id>" >&2
  exit 1
fi

# As IngestTokens does it: 32 random bytes, of which only the SHA-256 is stored.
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
