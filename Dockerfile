# Bun 1.4.5+a7733435c: immutable multi-platform image; see docs/deployment.md.
FROM oven/bun:1.4.5-debian@sha256:3dddea58e1f8f2240eca906b023fedb944f9a8352515a35309fd0c879fe00aaa AS bun-runtime

# Compile native code against the same distribution as the shipping runtime.
FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0 AS build
COPY --from=bun-runtime /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends g++ libarchive-dev ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json bun.lock ./
COPY coastal/package.json ./coastal/package.json
COPY patches/ ./patches/
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM bun-runtime AS production-dependencies
WORKDIR /app
COPY package.json bun.lock ./
COPY coastal/package.json ./coastal/package.json
COPY patches/ ./patches/
RUN bun install --frozen-lockfile --production

# Stage the selected runtime files once, keeping VFS build snapshots bounded.
FROM build AS runtime-payload
RUN mkdir -p /runtime-rootfs/app \
    && cp -a --parents build drizzle assets/taste-details.bin src/lib/server/db src/lib/server/build-identity.ts \
        src/lib/server/security/credentials.ts scripts/container-restore.ts scripts/migrate.ts scripts/runtime-audit.ts scripts/container-postgres.ts \
        scripts/container-child-exit.ts scripts/container-application.ts scripts/container-stderr.ts \
        scripts/container-shutdown-event.ts package.json LICENSE NOTICE.md THIRD_PARTY_NOTICES.md /runtime-rootfs/app/ \
    && install -Dm755 /usr/local/bin/bun /runtime-rootfs/usr/local/bin/bun \
    && install -Dm755 scripts/container-entrypoint.sh /runtime-rootfs/usr/local/bin/coast-entrypoint \
    && install -Dm755 scripts/container-restore.sh /runtime-rootfs/usr/local/bin/coast-restore \
    && for helper in postgres-upgrade-19 postgres-upgrade storage wait shutdown; do \
        install -Dm755 "scripts/container-$helper.sh" "/runtime-rootfs/usr/local/lib/coast-container-$helper.sh"; \
    done

FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0 AS runtime
ENV PATH=/usr/lib/postgresql/19/bin:$PATH
ENV NODE_ENV=production COAST_DATA_DIR=/data HOST=0.0.0.0 PORT=3000 CONNECTION_IDLE_TIMEOUT=60 SHUTDOWN_TIMEOUT=1 COAST_READING_EXTRACTOR=/app/build/reading-extractor
RUN mkdir -p /etc/postgresql-common && printf 'create_main_cluster = false\n' > /etc/postgresql-common/createcluster.conf \
    && apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
    && install -d /usr/share/postgresql-common/pgdg \
    && curl --fail --show-error --silent https://www.postgresql.org/media/keys/ACCC4CF8.asc -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc \
    && printf 'deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt trixie-pgdg main\n' > /etc/apt/sources.list.d/pgdg.list \
    && apt-get update && apt-get install -y --no-install-recommends postgresql-19 postgresql-client-19 postgresql-17 postgresql-client-17 postgresql-15 postgresql-client-15 tini gosu libarchive13t64 \
    && apt-get purge -y --auto-remove curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --user-group --create-home --home-dir /home/coast coast
COPY --from=runtime-payload /runtime-rootfs/ /
WORKDIR /app
COPY --from=production-dependencies /app/node_modules ./node_modules
RUN chmod -R a+rX /app \
    && command -v setsid && command -v timeout && command -v flock \
    && /usr/lib/postgresql/19/bin/postgres --version | grep -E 'PostgreSQL\) 19\.' \
    && chmod 755 /usr/local/lib/coast-container-postgres-upgrade-19.sh /usr/local/lib/coast-container-postgres-upgrade.sh /usr/local/bin/coast-entrypoint /usr/local/lib/coast-container-storage.sh /usr/local/lib/coast-container-wait.sh /usr/local/lib/coast-container-shutdown.sh
VOLUME ["/data"]
EXPOSE 3000
ARG COAST_BUILD_ID=unknown
RUN printf '%s\n' "$COAST_BUILD_ID" > /app/build/.coast-build-id
HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 CMD bun -e 'const response = await fetch("http://127.0.0.1:3000/api/v1/health"); process.exit(response.ok ? 0 : 1)'
ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/coast-entrypoint"]
