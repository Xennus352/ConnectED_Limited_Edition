#!/usr/bin/env bash
set -euo pipefail

log() { printf '\n[connect-ed] %s\n' "$*"; }

# ---------------------------------------------------------------------------
# Runtime configuration
# ---------------------------------------------------------------------------
export DATABASE_URL="${DATABASE_URL:-mongodb://127.0.0.1:27017/connected?replicaSet=rs0}"

if [ -z "${JWT_SECRET:-}" ]; then
  export JWT_SECRET="$(openssl rand -hex 32)"
fi

if [ -z "${CLIENT_ORIGINS:-}" ]; then
  if [ -n "${VERCEL_URL:-}" ]; then
    export CLIENT_ORIGINS="https://${VERCEL_URL}"
  else
    export CLIENT_ORIGINS="http://localhost:${PORT:-80}"
  fi
fi

export PUBLIC_URL="${PUBLIC_URL:-${CLIENT_ORIGINS}}"

# ---------------------------------------------------------------------------
# Local MongoDB replica set (Prisma transactions require a replica set).
# ---------------------------------------------------------------------------
if ! pgrep -x mongod >/dev/null 2>&1; then
  log "starting mongod"
  mongod \
    --dbpath /data/db \
    --bind_ip 127.0.0.1 \
    --port 27017 \
    --replSet rs0 \
    --fork \
    --logpath /var/log/mongodb/mongod.log
fi

log "waiting for replica set primary"
for _ in $(seq 1 30); do
  if mongosh --quiet --port 27017 --eval 'db.hello().isWritablePrimary' 2>/dev/null | grep -q true; then
    break
  fi
  mongosh --quiet --port 27017 --eval \
    'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})' >/dev/null 2>&1 || true
  sleep 1
done

if ! mongosh --quiet --port 27017 --eval 'db.hello().isWritablePrimary' 2>/dev/null | grep -q true; then
  log "mongodb replica set did not become primary"
  tail -40 /var/log/mongodb/mongod.log || true
  exit 1
fi

# ---------------------------------------------------------------------------
# Schema + demo data, then the API/static server on the platform port.
# ---------------------------------------------------------------------------
if [ ! -f /data/db/.connected-seeded ]; then
  log "applying Prisma schema"
  (cd /app/server && pnpm exec prisma db push --skip-generate)

  log "seeding demo data"
  (cd /app/server && pnpm exec tsx prisma/seed.ts --force) || log "seed skipped (data may already exist)"
  touch /data/db/.connected-seeded
fi

log "starting ConnectED on port ${PORT}"
exec node /app/server/dist/server.js
