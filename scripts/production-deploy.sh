#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
./scripts/backup-mongodb.sh
docker compose up -d mongodb
for attempt in {1..30}; do
  status="$(docker inspect connectED --format '{{.State.Health.Status}}')"
  if [ "$status" = healthy ]; then break; fi
  if [ "$attempt" = 30 ]; then echo "MongoDB is not healthy" >&2; exit 1; fi
  sleep 2
done
pnpm install --frozen-lockfile
pnpm --filter ./server db:generate
pnpm build
pnpm --filter ./client lint
# Schema changes must be reviewed separately; this deploy never resets or seeds data.
mkdir -p "$HOME/.config/systemd/user"
cp scripts/connected.service "$HOME/.config/systemd/user/connected.service"
systemctl --user daemon-reload
systemctl --user enable --now connected
systemctl --user restart connected
curl --retry 10 --retry-connrefused --retry-delay 1 --fail http://localhost:8000/api/ready
