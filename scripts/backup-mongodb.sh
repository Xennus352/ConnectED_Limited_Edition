#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
umask 077
DEST="${BACKUP_DIR:-$ROOT/.production/backups}"
mkdir -p "$DEST"
STAMP="$(date +%Y%m%d-%H%M%S)"
docker exec connectED sh -c 'exec mongodump --host 127.0.0.1 --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --db connected --archive --gzip' > "$DEST/connected-$STAMP.archive.gz"
tar -czf "$DEST/uploads-$STAMP.tar.gz" -C "$ROOT/server" uploads private-uploads
printf 'Backup saved in %s\n' "$DEST"
