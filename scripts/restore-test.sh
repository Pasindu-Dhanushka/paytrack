
#!/usr/bin/env bash

set -euo pipefail

cd "$(dirname "$0")/.."

COMPOSE=(
    sudo docker compose
    -f compose.yaml
    -f compose.ghcr.yaml
)

if [[ $# -ne 1 ]]; then
    echo "Usage: $0 <backup-file>"
    exit 1
fi

BACKUP_FILE="$1"

if [[ ! -s "$BACKUP_FILE" ]]; then
    echo "Backup file is missing or empty."
    exit 1
fi

TEST_DB="paytrack_restore_$(date -u +%Y%m%d_%H%M%S)_$$"

sudo -v

echo "Creating recovery database: $TEST_DB"

"${COMPOSE[@]}" exec -T db \
    createdb -U paytrack -T template0 "$TEST_DB"

echo "Restoring backup..."

"${COMPOSE[@]}" exec -T db \
    pg_restore -U paytrack \
    --exit-on-error --single-transaction \
    -d "$TEST_DB" < "$BACKUP_FILE"

echo "Verifying restored expense records..."

"${COMPOSE[@]}" exec -T db \
    psql -X -v ON_ERROR_STOP=1 \
    -U paytrack -d "$TEST_DB" \
    -c "SELECT COUNT(*) FROM expenses;"

echo "Restore successful!"
echo "Recovery database: $TEST_DB"
echo "Original database was not modified."
