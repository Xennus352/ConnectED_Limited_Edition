# ConnectED — single-container deployment (Vercel Container Runtime / Docker)
# Builds the Vite client and Express API, then runs them together with a
# local MongoDB replica set. The client uses the same-origin /api base URL.

# mongo:7 is Ubuntu 22.04 — the same distro as the runtime stage, so the
# Prisma query engine built here runs unchanged in the final image.
FROM mongo:7 AS build

RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates xz-utils openssl \
 && curl -fsSL https://nodejs.org/dist/v22.14.0/node-v22.14.0-linux-x64.tar.xz -o /tmp/node.tar.xz \
 && tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1 \
 && rm /tmp/node.tar.xz \
 && npm install -g pnpm@10 \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY client/package.json client/
COPY server/package.json server/
RUN pnpm install --frozen-lockfile

COPY client ./client
COPY server ./server

# Same-origin API: the Express server serves both /api and the built client.
ENV VITE_API_BASE_URL=/api
RUN pnpm --filter ./client build
# Prisma's postinstall cannot generate the client during pnpm install because
# the schema is not copied yet — generate it explicitly before tsc builds the
# server, otherwise types like MaintenanceStatus / PrismaClientKnownRequestError
# are missing.
RUN cd server && pnpm exec prisma generate
RUN pnpm --filter ./server build

# ---------------------------------------------------------------------------
FROM mongo:7

RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates xz-utils openssl \
 && curl -fsSL https://nodejs.org/dist/v22.14.0/node-v22.14.0-linux-x64.tar.xz -o /tmp/node.tar.xz \
 && tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1 \
 && rm /tmp/node.tar.xz \
 && npm install -g pnpm@10 \
 && mkdir -p /data/db /var/log/mongodb /app/server/private-uploads \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/client/package.json ./client/package.json
COPY --from=build /app/client/node_modules ./client/node_modules
COPY --from=build /app/server/package.json ./server/package.json
COPY --from=build /app/server/node_modules ./server/node_modules
COPY --from=build /app/client/dist ./client/dist
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/server/src ./server/src
COPY --from=build /app/server/prisma ./server/prisma
COPY --from=build /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./

# Runtime configuration. Secrets like JWT_SECRET are generated in the
# entrypoint unless explicitly provided by the platform.
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=80 \
    DATABASE_URL=mongodb://127.0.0.1:27017/connected?replicaSet=rs0 \
    FLEET_SIMULATION_ENABLED=false

COPY docker/entrypoint.sh /usr/local/bin/connected-entrypoint
RUN chmod +x /usr/local/bin/connected-entrypoint

EXPOSE 80
ENTRYPOINT ["/usr/local/bin/connected-entrypoint"]
