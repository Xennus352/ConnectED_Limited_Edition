# ConnectED production operation

Local production app: http://localhost:8000 (client, API, and Socket.IO).
The API binds to loopback by default in production. A public launch needs a real
HTTPS reverse proxy and matching PUBLIC_URL / CLIENT_ORIGINS in server/.env.production.
Do not expose the default demo accounts to the Internet.

## Operation

Run commands from the project directory:

    systemctl --user status connected
    systemctl --user restart connected
    journalctl --user -u connected -n 100
    docker inspect connectED --format '{{.State.Health.Status}}'
    curl --fail http://localhost:8000/api/ready

The installed user service has automatic restart enabled. User lingering is enabled
so it can start at boot without an interactive login. MongoDB uses its existing
Docker volumes and restart policy. The waste2wealth container remains stopped.

Deploy reviewed updates with scripts/production-deploy.sh. It backs up, builds,
checks lint, and restarts the service. It never seeds or resets the database.
MongoDB uses Prisma db push, not Prisma Migrate; review and back up before any
schema change. Do not use setup/db:reset against production.

## Backups

    ./scripts/backup-mongodb.sh

This writes a private Mongo archive and both public and private upload archives to
.production/backups. These files contain personal data. Keep them private and copy
them to protected off-host storage. Backup execution is manual; no recurring job is
configured. A restore was verified into connected_restore_check, leaving the live
database unchanged. That isolated restore database and connected_test_readiness
are verification artifacts and may be removed after review.

To restore, use mongorestore with an explicit destination namespace. Never restore
over live data without a reviewed recovery plan and a fresh backup.

## Verified 2026-12-04

- Client and server build pass.
- Client lint: zero errors, 18 warnings remain.
- All 22 server tests pass, including both MongoDB integration tests, in an isolated database.
- MongoDB health is healthy; the app database readiness endpoint passes.
- Sample admin, teacher, student, parent, driver login and profile requests return 200.
- Backup archive successfully restores into a separate verification database.
- Production HTML and the same-origin API are served on port 8000; Vite dev server stopped.

Fixed attendance null/missing-field idempotency and timetable transaction retries.
The attendance test now checks that a correction adds one audit record while
preserving earlier draft-edit audit records, instead of assuming no earlier edits.

## Remaining public-launch requirements

- Real domain, HTTPS certificate/proxy configuration, and updated allowed origins.
- Replace or disable shared-password demo accounts and privately issue real users' credentials.
- Schedule protected off-host backups and alerts; verify recovery periodically.
- End-to-end browser checks of every role and workflow, including real-device GPS,
  chat attachments, notifications, and the external AI service. These are not
  certified by the server tests or the login smoke checks.
- Current uploads remain public bearer URLs for existing avatar/chat compatibility.
  Responses are sandboxed/download-only to reduce active-content risk, but private
  chat attachments still need per-conversation authenticated delivery before real
  sensitive documents are used.
- One isolated deployment per school; multi-school tenancy is not implemented.

The local production runtime is operating. This is not a certification that every
feature is tested or that a public school deployment is ready for sensitive data.
