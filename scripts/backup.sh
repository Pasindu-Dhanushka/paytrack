
#!/usr/bin/env bash

set -euo pipefail

cd "$(dirname "$0")/.."

umask 077

COMPOSE=(
    sudo docker compose
    -f compose.yaml
    -f compose.ghcr.yaml
)

BACKUP_DIR="$HOME/paytrack-backups"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

TIMESTAMP=$(date -u +%Y%m%d_%H%M%S)

TEMP_FILE=$(mktemp "$BACKUP_DIR/.paytrack-${TIMESTAMP}-XXXXXXXX")
BACKUP_FILE="${TEMP_FILE%/*}/${TEMP_FILE##*/.}.dump"

trap 'rm -f -- "$TEMP_FILE"' EXIT

echo "Starting database backup..."

"${COMPOSE[@]}" exec -T db \
    pg_dump -U paytrack -d paytrack -Fc \
    > "$TEMP_FILE"

test -s "$TEMP_FILE"

mv "$TEMP_FILE" "$BACKUP_FILE"

echo "Backup successful!"
echo "Backup file: $BACKUP_FILE"

ls -lh "$BACKUP_FILE"
