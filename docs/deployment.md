# Running Coast

The default image contains Bun, Coast and PostgreSQL. `compose.yaml` builds it locally, exposes application port 3000 and persists everything under one `/data` volume. The Compose file sets `ORIGIN` to `http://localhost:3000` by default. For LAN or public access, edit that value to the exact address users open, including scheme and port. Leave `DATABASE_URL` blank for bundled PostgreSQL, or set it to an existing PostgreSQL database URL. Open the Coast address, create the first administrator and connect TMDB with an API key or read access token. Later accounts register through the configured invite-only or open signup policy.

Runtime `ORIGIN` remains supported with the official Bun adapter through Coast’s pinned, build-verified adapter patch; see the [Kit 3 migration record](audits/2026-10-21-sveltekit-3.md). Invalid origins fail startup. Coast supports ordinary HTTP on trusted local networks. Terminate public TLS at your reverse proxy and set Compose `ORIGIN` to the public HTTPS origin; HTTPS session cookies are Secure. Do not configure forwarded-header trust unless the proxy removes incoming client-supplied versions of those headers. Coast sends no analytics to an external service. [Local analytics](analytics.md) defaults off and uses the installation’s database and backup retention.

Page asset preload hints are carried in HTML rather than a large duplicate `Link` response header, keeping ordinary reverse-proxy header buffers sufficient. If an older image returns nginx's “upstream sent too big header” error, updating Coast resolves it; a host-specific `proxy_buffer_size 16k`, `proxy_buffers 8 16k`, and `proxy_busy_buffers_size 32k` also accommodates that image.

The production server saves its immutable browser assets under `runtime/browser-assets` on the data volume. It serves assets from up to two previous builds, each for up to seven days after replacement, so open tabs can still load their original JavaScript and styles after an update. The first release with retention seeds the archive. HTML and the version endpoint always come from the running release.

## Storage and PostgreSQL

The mount contains `postgres/`, `artwork/`, `secrets/` and `runtime/`. A fresh filesystem mounted at `postgres/` may contain an empty `lost+found`; Coast retains it and initializes PostgreSQL in `postgres/19/`. Recovered files or other unrecognized contents still stop initialization. Credentials are encrypted using `secrets/credentials.key`; losing that key makes saved provider credentials unreadable. Back up the database and the entire secrets directory together. Stop the container before a filesystem-level database backup, or use PostgreSQL's supported logical backup tools while running. Keep the mount private to the installation administrator. `artwork/` holds Coast's own copies of posters and backdrops, up to the size set in Backstage (10 GB at first) plus the covers people picked; losing it loses only picked covers whose source is gone. Coast sets `secrets/`, `artwork/` and `runtime/` to mode `700`; secret files use mode `600`.

With no `DATABASE_URL`, startup uses bundled PostgreSQL 19, creates a dedicated non-superuser Coast database owner, runs schema migrations and starts the application. Updating a container with an existing bundled PostgreSQL 15 database automatically performs a verified backup and copy-mode upgrade through 17 to 19 before the application starts. The original 15 cluster and database-plus-secrets backup remain on the volume. Upgrade failure or interruption stops startup without selecting or initialising a replacement database. See [automatic upgrade and recovery](postgresql-19.md) for space requirements and recovery. PostgreSQL listens only on loopback inside the container. The supervisor stops both processes if either exits, and forwards shutdown signals. Keep an independent backup before updating images.

Set `DATABASE_URL=postgresql://user:password@database-host:5432/coast` in the Compose environment to use an existing PostgreSQL database. The database must already exist and its user must be allowed to run Coast migrations. Bundled PostgreSQL will not start. Keep `/data` mounted for credentials, artwork and runtime state even with an external database.

### Shutdown and readiness

TERM and INT stop new application work and close the application SQL pool; open requests and queries get one second. The application then ends its process, even when a job still waits for another service. That job runs again after the next start. The supervisor gives the application or an in-progress migration three seconds to exit, then kills remaining owned descendants. Bundled PostgreSQL then receives fast shutdown (`SIGINT`), which disconnects clients and rolls back open transactions. After 18 seconds it escalates to immediate shutdown (`SIGQUIT`), waits two seconds, and kills remaining owned processes if needed. Repeated signals do not restart cleanup. Startup failures use the same cleanup path; the supervisor preserves the original exit status.

The supervisor's total wait budget is at most 27 seconds, plus bounded best-effort diagnostic writes. Keep the existing Compose `stop_grace_period: 40s`, and use an equivalent grace period with other managers. Some allow less by default: Apple's `container stop` kills everything after five seconds, so pass `--time 30` there. Coast normally closes within that limit too, but a database with much left to write may not. `COAST_SHUTDOWN_APP_SECONDS` (at most 5, normally 3), `COAST_SHUTDOWN_DATABASE_SECONDS` (at most 18) and `COAST_SHUTDOWN_IMMEDIATE_SECONDS` (at most 2) accept positive integer seconds only. Kernel processes stuck in uninterruptible I/O may remain unreaped, which is recorded when diagnostic storage is available.

Immediate shutdown and KILL are recovery fallbacks: they interrupt requests and require PostgreSQL crash recovery on the next start. This does not repair corrupt storage or guarantee durability after filesystem or hardware faults. Coast does not stop an external PostgreSQL server.

`GET /api/v1/health` returns 200 only after a successful database probe, or 503 when stopping or when that probe fails or exceeds one second. Health requests bypass the diagnostic-settings lookup. Concurrent polls share a probe, and a cancelled probe must settle before another starts. Responses use `Cache-Control: no-store`.

After startup, a temporary external database outage leaves the frontend running but unavailable; existing queue workers retain durable work and retry on their normal schedule. Readiness returns to 200 only after a successful probe following database recovery. Coast does not retry interrupted transactions automatically or report them as committed. A bundled PostgreSQL process exit still stops the container as a unit so the container manager can restart it.

Some host bind mounts, including Apple Container's VirtioFS mounts, allow file writes but reject ownership changes (`chown`). With an external `DATABASE_URL`, Coast can use such a mount if the container's `coast` user (UID `10001`) can write the `secrets/`, `artwork/` and `runtime/` directories and their private permissions can be verified. Set the host directory ownership/permissions accordingly; Coast checks access as the actual service user before starting. The bundled PostgreSQL database additionally requires its data directory to be owned by the container's `postgres` user. If the mount cannot provide that, startup stops with guidance. Use the default POSIX-compatible named volume (`coast-data`) or another managed POSIX volume for bundled PostgreSQL, or configure an external `DATABASE_URL` when using a VirtioFS bind mount.

When a new image uses a different PostgreSQL UID or GID, Coast adjusts ownership on the selected bundled database cluster before starting PostgreSQL. The repair requires a managed volume that supports ownership changes. Clusters with linked files, such as external tablespaces, require manual ownership repair before startup.

## Registration and onboarding

Coast requires an enabled TMDB connection for normal site access. Upgrades retain the existing connection. If it is missing or disabled, administrators can sign in and finish setup at `/setup`. Coast verifies new credentials when saving them. During a temporary TMDB outage, users can still access saved data.

Administrators choose invite-only or open registration and require Jellyfin, Trakt, either service, or no connection under Settings → Policies. The defaults are invite-only and Jellyfin required. Accounts register with a username, display name and matching passwords (8–128 characters, including an uppercase letter, lowercase letter and special character), then connect their services, optionally upload a profile picture or use a connected service image, and wait for initial imports. The requirement is captured when each account registers. When linking Trakt, Import is on and Export is off by default. A new account can import history, progress, ratings, watchlist and lists. You can change directions and categories later in Settings → Connections. Initial imports use the existing serialized queue and provider cooldowns.

Sign-in uses Coast credentials: a password, a code or link by email, or a passkey. See [Signing in and security](sign-in.md). Jellyfin is connected during onboarding, not used as a sign-in method. Existing accounts without a Coast password need an administrator to set one in user settings. The startup administrator recovery credential and recovery route have been removed.

## Connected services and pending work

An administrator must approve service instances. Only HTTP(S) and approved ports are permitted. Private LAN addresses require explicit instance approval; loopback, link-local, cloud metadata, multicast and transition-network targets are rejected even with LAN approval. Coast resolves and checks every address, then pins the connection to one checked address while preserving HTTPS hostname verification. Redirects are rejected: configure the final service URL, including any reverse-proxy path prefix. Fetches have time and response-size limits. The [Bun networking documentation](https://bun.sh/docs/runtime/networking/fetch#connecting-to-a-specific-address) describes the native fetch mechanism used for pinned connections.

External actions remain durable in PostgreSQL without a default expiry. Transient failures retry with increasing delays, up to six hours between attempts. A permanent failure requires retry or cancellation and blocks later actions for that user's connection to preserve their order. Cancellation is available while pending or failed, not once an external action is running. Successful retries and cancellation clear the corresponding failure notice. Execution is at least once after a worker crash; adapter operations must use idempotent provider semantics or reconcile prior remote results.

## Bun runtime pin

The image and CI use **Bun 1.4.5+a7733435c**, the stable security release. Both dependency stages inherit the immutable multi-platform image `oven/bun:1.4.5-debian@sha256:3dddea58e1f8f2240eca906b023fedb944f9a8352515a35309fd0c879fe00aaa`. CI extracts that binary and verifies its exact revision. Update Dockerfile, CI and package metadata together. Build and runtime use the same pinned Debian 13 trixie base and supported distro compiler/libarchive packages.

Local development should use this stable Bun revision and PostgreSQL 19 with matching client/backup tools. `bun run check` uses stable TypeScript 7.0.2 through svelte-check's supported `--tsgo` mode; the `typescript` 6.0.3 package remains for JavaScript compiler API consumers. See [PostgreSQL upgrades and recovery](postgresql-19.md).

## Local development and checks

Install C++17 and libarchive development headers (`g++ libarchive-dev` on Debian, libarchive with Homebrew on macOS), then install the locked Bun dependencies, set `DATABASE_URL` for a development database, set `COAST_DATA_DIR` to a writable local directory such as `.data`, run `bun run db:migrate`, then `bun run dev`. The dev server listens on all network interfaces; use the Network URL printed by Vite (usually `http://<your-LAN-IP>:5173`) from another device on the same LAN. Sign in separately on each device. `bun run dev` builds the native comic extractor; `bun run build` produces its shipping binary without a database connection. See [server reading delivery](reading.md#server-comic-delivery) for private disk ownership, budgets and non-container operation. The development data directory and secrets are excluded from the OCI build context.

Run `bun run code:inventory`, `bun run ui:inventory:check`, `bun run check`, `bun run test` and `bun run build`. For database suites, set `TEST_DATABASE_URL` to an account allowed to create databases and run `bun run test:db`. The runner creates and removes a disposable database for each suite; it does not test against the database named in that URL. Never point mutation suites at a deployed database. Approved actual-data checks use a private disposable restore, with its scope and cleanup recorded. See [performance methods](performance.md) for focused regression and browser checks.


## Recovery verification

Back up the database and `secrets/` together. A logical database restore without the original credential key cannot recover provider tokens. Use a private backup directory (`umask 077`), and preserve secret-file permissions. Keep backups outside the application's transient/cache retention directories.

On installations using bundled PostgreSQL, **Settings → Backups** lets administrators choose how many snapshots to keep, set the recovery certificate, run a backup, and review its result. The daily backup is turned on and timed under Automations in the new interface. Automatic backups start disabled and pause in Developer mode. Coast runs at most one backup at a time. If Coast is offline at the chosen time, it can catch up later that calendar day. A failed run can be retried with **Back up now**.

Generate a public RSA certificate and its private key outside the Coast data directory. Keep the private key and its passphrase somewhere you can recover them independently of the server. Paste only `recipient.pem` into the Backups settings. An existing RSA recovery certificate can also be used.

```sh
umask 077
openssl req -x509 -newkey rsa:3072 -days 3650 -subj '/CN=Coast Backup' \
  -keyout recovery-key.pem -out recipient.pem
```

Coast writes a PostgreSQL logical dump, an archive of `secrets/` and uploaded avatars, and a checksum manifest under `/data/backups` (the `backups` folder in the Coast data mount). Both archives are encrypted with CMS AES-256-GCM for the configured certificate. Coast publishes the folder after capture and checksum generation, then applies retention to its own completed snapshots. Keep older private keys as long as any backup still uses them. The data mount must allow Coast to write to a private `backups` directory.

### A copy on another drive

Snapshots live on the same drive as Coast's data. To survive losing that drive, mount a folder on another drive into the container and name it in `COAST_BACKUP_COPY_DIR`, for example `-v /Volumes/Other/Coast-backups:/backup-copies -e COAST_BACKUP_COPY_DIR=/backup-copies`. The folder must be writable by the Coast account. After each backup Coast copies the snapshot there, reads it back against the recorded checksums, and only then gives it its final name. It keeps the same number of snapshots in both places and leaves other files alone. If the copy fails, the backup itself still counts and the Backups page says that the second copy is missing. The copies stay encrypted, so keep the recovery key somewhere else again.

### Rehearse a restore

The image includes `coast-restore`. It works on an empty data folder only, so it cannot replace a running installation. With `--rehearse` it restores the backup, checks it, and deletes the restored copy. Coast itself never starts, because a restored copy holds working service sign-ins and queued work. Use the image that made the backup, or a newer one.

```sh
docker volume create coast-rehearsal
docker run --rm -it --network none --memory 4g --entrypoint coast-restore \
  -v coast-rehearsal:/data \
  -v /path/to/backups/coast-app-…:/restore/snapshot:ro \
  -v /path/to/recovery-key.pem:/restore/recovery-key.pem:ro \
  ghcr.io/tdeverx/coast:preview --rehearse
docker volume rm coast-rehearsal
```

It asks for the key's passphrase. It then checks both files against the manifest, restores secrets, avatars and the database, counts accounts, titles and history, and opens every saved service sign-in with the restored key. Allow free space for the whole restored database, and memory of about three times the size of `database.cms`: OpenSSL opens the archive as a whole, and a 950 MB file took 2.6 GB. With Apple's `container` tool the same options apply; use `container` in place of `docker`.

### Restore for real

1. Stop the old Coast. Two copies would both sign in to your services and both send queued work.
2. Run the command above without `--rehearse`, with a new, empty data folder or volume as `/data`. A failed restore removes what it wrote.
3. Start Coast normally with that folder as `/data`. It applies any newer database updates by itself.
4. Sign in, and look at the Backups page and at one connected service.

Keep the old data folder until the restored Coast has run for a few days. Anything done only in Coast after the backup was made is lost; connected services can fill in what they recorded themselves.

### By hand

The archives can also be opened without the image. Verify the two ciphertext hashes in `manifest.json` and decrypt into private scratch storage. Use `app-files.cms` and `app-files.tar.gz` in the same command for the app archive.

```sh
openssl cms -decrypt -inform DER -binary -in database.cms \
  -inkey /path/to/recovery-key.pem -out database.dump
```

Restore into a fresh database using `pg_restore --exit-on-error` as a PostgreSQL administrator, with the Coast role already created. Preserve the original object owners and grants, including any privileged extensions. Extract the app archive into the restored Coast data directory and keep `secrets/` private and readable by the Coast account. Check database contents, credential decryption and app readiness before putting a restored instance online. Use the build recorded in the manifest or a compatible release. Coast's Backups page reports capture status. A successful restore rehearsal is a separate check.

Create the restore target explicitly as UTF-8, for example `createdb --template=template0 --encoding=UTF8 --owner=coast coast_restore`. Do not inherit a host's SQL_ASCII template: Coast uses Unicode-normalized indexes, which cannot be restored into SQL_ASCII. Confirm `SHOW server_encoding` returns `UTF8` before restoring.

`TEST_DATABASE_URL=… bun run test:recovery` exercises a logical PostgreSQL dump/restore using only newly created UTF-8 disposable databases and fixture credentials. It requires matching `pg_dump`/`pg_restore` tools and permission to create databases. It verifies Unicode retention, fresh-process decryption with the restored key, rejection with a different key, and retention of queued work. It does not restore an installation or alter its configured database. The isolated `coast-backup-db.test.ts` suite additionally captures and decrypts Coast’s actual encrypted database/app archives, checks their manifest hashes, restores a fresh UTF-8 database and verifies password login and provider-key decryption in a fresh process. After building Coast, `COAST_TEST_RECOVERED_APP=1 TEST_DATABASE_URL=… bun scripts/test-database.ts coast-backup-db.test.ts` also boots the restored production application on a temporary loopback port and checks readiness, browser-session login, an authenticated page and a tracking update. These drills use synthetic accounts and disposable databases; they never target the configured installation database. See [the audit follow-up](audits/2026-10-02-follow-up.md) for tested scope and the optional local container workflow.

Transient cleanup runs through existing provider maintenance: expired login sessions, unapproved previews, old unused invites, ended synced rooms and diagnostics. History, playback evidence, redeemed invites, approved cleanup previews and completed jobs that changed something remain durable. Finished jobs that only reread a service, such as `jellyfin.reconcile` and `seerr.sync`, go after 30 days, except the newest of each account and any a notification is about. Once nothing is left to clean up, a table that is less than half full is written anew with `REPACK (CONCURRENTLY)`, one an hour, so its empty space goes back to the disk. This needs PostgreSQL 19, which Coast brings along, and is skipped on an older database of your own. Artwork cache has a separate bounded eviction policy.

## Runtime diagnostics and image builds

The image sets Bun’s production `IDLE_TIMEOUT=60` to allow requests that take longer than the adapter’s earlier ten-second default. A handler’s recorded 200 response does not prove the proxy or browser received it. Check client and proxy failures alongside application timings before changing timeouts.

The supervisor retains bounded child-exit evidence in `/data/runtime/child-exits.jsonl` and its rotated file, plus shutdown stages in `runtime/shutdown-events.jsonl` and `.1` (128 KiB each). Application and migration stderr each have two private 256 KiB segments in `runtime/application-stderr.log` and `runtime/migration-stderr.log`. Inspect these after an unexpected shutdown; restarting can replace ordinary container console logs. Raw stderr may contain sensitive details and is excluded from web diagnostic exports. See [diagnostic logging](diagnostic-logging.md) for safe exports and retention. Current memory counters alone cannot establish the cause of an earlier process exit.

The preview workflow verifies inventory, types, tests, isolated database suites and the production build. Images then build on native AMD64 and ARM64 runners with separate caches and health smoke checks; the combined manifest is published after both succeed. A green verification job alone does not mean image publishing has finished. Publishing an image does not update a running installation.

### People at home behind a proxy

Sharing the bandwidth leaves out people at home, which Coast tells by a private client address without a public one in `X-Forwarded-For`, `X-Real-IP`, `CF-Connecting-IP` or `Forwarded`. Let the proxy send one of these. Without them everyone seems to be at home, and nobody is limited; switch "Leave out people at home" off then. These headers can only make someone count as outside, so a forged one gains nothing.

### Shared playback links behind a proxy

Reusable playback links need the same correct public `ORIGIN` as the browser app. Use HTTPS for Android/Quest clients. The resolver supports browser document requests, native media requests and HEAD probes; do not cache share pages, playlists, redirects or segments. Redact `/share/*` bearer paths and `/api/share/*` query capabilities from proxy access logs. Revocation blocks subsequent requests, not media already downloaded by a player.

Coast uses the adapter's client address for approximate cookie-free viewer leases. Behind a reverse proxy, configure the adapter's `ADDRESS_HEADER` and `XFF_DEPTH` for the actual trusted proxy chain only if the proxy removes incoming forged forwarding headers and Coast cannot be reached around that proxy. Without trustworthy forwarding, many viewers with the same player user agent may appear as one proxy address and merge into one estimate. Do not trust arbitrary `X-Forwarded-For` values in application code to inflate or separate viewer counts. Browser grants remain separate. See [playback sharing](synced-experiences.md#reusable-playback-links) for budget semantics and native-player acceptance limits.
