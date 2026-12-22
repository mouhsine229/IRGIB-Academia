#!/bin/sh
set -eu
: "${POSTGRES_USER:?Set POSTGRES_USER}" "${POSTGRES_DB:?Set POSTGRES_DB}"
dest="${BACKUP_DIR:-./backups}"
mkdir -p "$dest"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB" > "$dest/irgib-$stamp.dump"
find "$dest" -type f -name 'irgib-*.dump' -mtime +14 -delete
printf 'Created %s\n' "$dest/irgib-$stamp.dump"
