# ConnectED — single-container deployment (Vercel Container Runtime / Docker)
# Builds the Vite client and Express API, then runs them together with a
# local MongoDB replica set. The client uses the same-origin /api base URL.

# mongo:7 is Ubuntu 22.04 — the same distro as the runtime stage, so the
# Prisma query engine built here runs unchanged in the final image.
FROM mongo:7 AS build

RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates gnupg openssl \
 && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
 && apt-get install -y --no-install-recommends nodejs \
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
RUN pnpm --filter ./server build
RUN cd server && pnpm exec prisma generate

# ---------------------------------------------------------------------------
FROM mongo:7

RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates openssl \
 && npm install -g pnpm@10 \
 && mkdir -p /data/db /var/log/mongodb /app/server/private-uploads \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/client/node_modules ./client/node_modules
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
