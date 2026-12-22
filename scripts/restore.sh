#!/bin/sh
set -eu
file="${1:?Usage: scripts/restore.sh backup.dump}"
test -f "$file"
printf 'This replaces the selected database. Confirm by setting RESTORE_CONFIRM=YES.\n'
test "${RESTORE_CONFIRM:-}" = YES
: "${POSTGRES_USER:?Set POSTGRES_USER}" "${POSTGRES_DB:?Set POSTGRES_DB}"
docker compose exec -T db pg_restore --clean --if-exists --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$file"
