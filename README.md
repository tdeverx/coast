<div align="center">
  <img src="static/coast-mark.png" alt="Coast mark" width="112" />
  <h1>Coast</h1>
  <p>A self-hosted home for what you watch, play and listen to.</p>
  <p>Your library, progress and friends, together in one place.</p>
  <p>
    <a href="https://github.com/tdeverx/coast/actions/workflows/verify-and-publish-preview.yml"><img alt="Build and preview image" src="https://github.com/tdeverx/coast/actions/workflows/verify-and-publish-preview.yml/badge.svg?branch=main"></a>
    <a href="LICENSE"><img alt="AGPL-3.0-only" src="https://img.shields.io/badge/license-AGPL--3.0--only-blue.svg"></a>
  </p>
  <p><a href="#what-you-can-do">Features</a> · <a href="#experiments">Experiments</a> · <a href="#start-coast">Get started</a> · <a href="docs/README.md">Documentation</a></p>
</div>

> [!WARNING]
> Coast is an early preview. Updates can include breaking changes, so **back up your data before upgrading**. Databases from the earlier prototype are not supported.

Coast brings your media and personal tracking together without making your collection depend on one server. Browse what is available, keep a watchlist, resume an episode, and see what your friends are enjoying. Connect Jellyfin for playback and Trakt for personal tracking; add other services when you need them.

Films and TV are the core experience. Music, games and shared playback are available as optional experiments. Coast runs on your own server and stores its data there.

![The Magicians show page in Coast, with its hero and Seasons row](docs/screenshots/the-magicians.jpg)

## What you can do

### Find your next title

Discover trending and recent releases. For You brings together Continue, Next, favourites, recommendations and activity, with personalised rows that appear as you scroll.

Personalised rows use cached provider suggestions and your own taste signals across enabled media. Friend popularity is part of those rows; recommendations do not automatically add items to your Collection.

### Keep your own collection

Track progress, history, ratings, favourites, saved titles and lists—even when a title is not currently playable. Choose what automatically joins your Collection.

### Browse your libraries

Explore connected media, then narrow it down with Collection and Available filters. Both default off in Library; profile libraries show that person's Collection.

### Play from Jellyfin

Watch films and episodes with resume positions, subtitles and a persistent player. Request missing media through Seerr when it is configured.

### Stay connected

Add friends, send recommendations, react to activity and see taste matches. Friends and notifications open in panels so you can keep browsing.

### Choose what you share

Profiles default to friends only, with public and private options. Control live activity sharing separately, and choose a private site, public profiles only, or public read-only browsing.

### Manage your installation

Invite users, choose signup requirements, inspect sync jobs and review server streams and recorded sessions. Developer mode pauses automatic work while keeping manual actions available.

### Use your data

Create scoped API tokens for reads and supported writes, and connect signed webhooks. Your tokens are limited to the permissions you select.

### Measure performance

Run local benchmarks and compare results over time. Saved measurements help you spot changes in database and server workloads.

### Sync you can follow

**Settings → Jobs & schedules** shows what is running, waiting, needs attention, is scheduled next, or is manual. Each task shows its last result and timing, with **Run now** and **Retry** where applicable. Automations in the new interface sets the timing of Coast’s main tasks; the rest keep the timing they have. Long imports can pause at saved checkpoints so higher-priority work can proceed; initial imports take priority over routine background work. Detailed job history remains in the logs.

The optional [Jellyfin companion](docs/jellyfin-companion.md) provides server change hints, live activity and stream updates so Coast can target changed items. It also supports trailer crop analysis. Native polling remains available when the plugin is unavailable.

### Explore without losing your place

Media details open in a rounded panel that expands as you scroll. Follow seasons, issues, credits and related titles inside it, then go Back or close it to return to your original page. This is the standard signed-in interface, with no feature switch. Direct links still work as full pages.

## Experiments

Administrators grant access per account in **Settings → Feature availability**. Available experiments appear in **Settings → Features**. Administrators and members can edit the same enabled preference, and disabling a feature preserves saved data.

Dynamic For You and personalised recommendations are standard features. The Settings redesign is a separate, off-by-default experiment. The [experiment guide](docs/experimental-features.md) explains each feature’s behaviour and limits.

**Personalise** opens the card layout editor from the account menu. It requires an administrator grant for **Media card layouts**, which defaults to off. Saved layouts follow the account across devices. Choose a card type, adjust its metadata or badges, and select **Save** to apply the layout.

### Music

Browse Jellyfin artists, albums and tracks; keep listening history and queues; listen while browsing. Playable albums and tracks use Play as their main card action.

### Gaming

Discover games through IGDB, import Steam ownership, playtime and supported achievement progress, and track playthroughs and sessions. Steam ownership is availability evidence, not proof of a local installation.

### Books & comics

Find books through Open Library and comic issues through Comic Vine, browse them through Search, Discover and Library, and track your reading by page in Continue and Next. These are independent experiments and work without Jellyfin. Read your own PDF, EPUB or CBZ/CBR/CB7/CBT comic files, resume bookmarks, connect accessible Jellyfin books and synchronize reading locations in parties. Comic Vine requires an administrator API key and permits non-commercial use only. See [reading experiments](docs/reading.md).

### Parties

Invite friends into a shared video or audio session with synced playback, participant controls and buffering policies. Each person needs their own permitted source; listening also requires Music.

### Planning & calendar

Schedule titles and reminders. Upcoming on For You shows known releases for watchlisted titles and tracked shows.

## Still being refined

Coast is actively developed. These areas have implementations, but need broader acceptance or further polish:

- **Provider and playback compatibility:** real-account Trakt and Seerr journeys, reconnects, genuine sync conflicts and playback across more devices and sources.
- **Recommendations and first-run experience:** better exact-next-item choices, more useful guidance during imports, and clearer empty Collections for new users.
- **Performance and recovery:** continued measurement of imports, queries, rendering and resource use. Benchmarks and runtime diagnostics are available; a benchmark is not a live playback or browser performance test.
- **Social details:** validate privacy, live activity and taste scores with more real accounts, and revisit what friend avatars communicate.

See [release readiness](docs/readiness.md) and the [performance guide](docs/performance.md) for verification evidence. Fixture tests do not establish compatibility with every live provider or device.

## Planned and under consideration

These are roadmap ideas, not available features or promises of a release date.

### Planned follow-ups

- Separate profiles under one account.
- Playback without personal tracking.
- Richer social recaps.
- A dedicated pass on challenges and achievements.

### Ideas to revisit

- Profile comparison charts.
- Collaborative lists, groups, shared queues and polls.
- Chat or reaction overlays during parties.
- More verified book editions and book-series relationships.
- More Library, search and playback conveniences.

The chart gallery in the UI preview explores designs with fictional data. The full [roadmap](docs/roadmap.md) records priorities, parked proposals, open questions and the privacy and provider requirements for future work.

## Start Coast

Use Docker Desktop or another Docker installation with `docker compose` available. The default image includes Coast and PostgreSQL; no separate database service is required.

1. Create a folder for your installation and open a terminal in it.
2. Download the Compose file:

   **macOS, Linux, WSL or Git Bash**

   ```sh
   curl -fsSLo compose.yaml https://raw.githubusercontent.com/tdeverx/coast/main/compose.yaml
   ```

   **Windows PowerShell**

   ```powershell
   Invoke-WebRequest https://raw.githubusercontent.com/tdeverx/coast/main/compose.yaml -OutFile compose.yaml
   ```

3. Pull the preview image and start Coast:

   ```sh
   docker compose pull
   docker compose up -d --no-build
   ```

4. Open <http://localhost:3000> and create your administrator account. Enter a username, display name and matching passwords of 8–128 characters, including an uppercase letter, a lowercase letter and a special character. Email is optional for the first administrator.
5. Enter your TMDB API key or read access token to finish setup. You can get either credential from your [TMDB API settings](https://www.themoviedb.org/settings/api).

The published image is `ghcr.io/tdeverx/coast:preview`, built for `linux/amd64` and `linux/arm64`. Compose exposes port `3000` and uses the persistent `coast-data` volume for the database, encrypted service credentials, artwork and runtime state. Keep that volume when updating.

### LAN access and reverse proxies

Set `ORIGIN` in `compose.yaml` to the exact address people use to open Coast, including the scheme and port. For example:

```yaml
ORIGIN: http://192.168.1.20:3000
```

Use your server's actual LAN address, then apply the change with `docker compose up -d --no-build`. Other devices can open that same address.

For a public domain, terminate HTTPS at your reverse proxy and use its public address, such as `ORIGIN: https://coast.example.com`. Administrators can keep the website private, allow public profiles only, or enable public read-only browsing; profile privacy still applies, and public browsing does not grant playback access. See [deployment](docs/deployment.md) for storage, proxy and external PostgreSQL configuration.

### Services and new accounts

Configure shared services in **Settings → Integrations**. Personal service accounts are linked under **Connections** or during registration.

In **Settings → Policies**, administrators choose:

- **Registration:** invite-only or open sign-ups.
- **Required connection:** Jellyfin, Trakt, either, or none.

The defaults are invite-only registration with Jellyfin required. Configure an approved Jellyfin server before inviting users under that policy. Administrators create expiring, single-use codes in **Backstage → People** in the new interface.

New users create their Coast username, display name and password, connect their services, and optionally upload a profile picture or choose a connected-service image. Animated GIFs keep their animation. Selected initial imports finish on a loading screen before users enter the app; failed imports offer recovery actions.

Sign-in uses Coast credentials. Jellyfin is a media connection, not a sign-in method. Choose Import and Export separately for each Trakt feature when linking or in Settings → Connections. Common imports start on. Every export starts off. Existing Jellyfin-only accounts need an administrator to set a Coast password.

### Updates

From your installation folder:

```sh
docker compose pull
docker compose up -d --no-build
```

Back up the database and the entire `secrets/` directory together before upgrading. The credential encryption key lives in that directory; restoring the database without its original key cannot recover saved provider tokens. See [backup and restore verification](docs/deployment.md#recovery-verification).

### Build from source

```sh
git clone https://github.com/tdeverx/coast.git
cd coast
docker compose up --build -d
```

This uses the same Compose configuration and persistent volume. Set `DATABASE_URL` in Compose to use an existing PostgreSQL database instead of the bundled one. The database must already exist, and its account must be allowed to run migrations. Keep `/data` mounted for credentials, artwork and runtime state in either setup.

## Connected services

| Service | What it adds |
| --- | --- |
| **Jellyfin** | Accessible server media, playback, activity import and supported tracking reconciliation. |
| **TMDB** · required | Film and TV metadata, episode order, discovery and background catalogue maintenance. |
| **Trakt** | Account linking, tracking and list imports, live activity and independently configured exports. |
| **Seerr** | Media requests and request status. |
| **IGDB** · experimental | Game search, metadata and catalogue imports. |
| **Steam** · experimental | Owned games, playtime and achievement progress, with ownership-based availability. |

Once the administrator connects TMDB, users can track media, build lists and use profiles without linking a personal provider account if the registration policy allows it. Playback depends on the user's access to the connected media server. Steam ownership does not prove a game is installed locally.

Provider settings determine what is imported and exported. Trakt Collection export is opt-in and uses previews for projection changes and cleanup. Live Trakt and Seerr acceptance still needs deliberate real-account testing.

Keep API keys and passwords in Coast's settings. Do not include them in source control or bug reports. Saved provider credentials are encrypted. Coast sends no analytics to an external service. Administrators can enable [local activity analytics](docs/analytics.md), including submitted searches and profile activity. Collection defaults off, and only administrators can read analytics reports.

More detail: [Collection and Library](docs/collection.md) · [Music](docs/music.md) · [Games](docs/games.md) · [Social](docs/social.md) · [Provider behavior](docs/providers.md).

## API access

Create scoped, expiring tokens in **Settings → API access** for catalogue, Collection, Library and progress reads, tracking and relationship writes, and signed webhooks. Writes require idempotency keys; tokens do not grant playback, administrator access or another user’s data. See the [Public API guide](docs/public-api.md) for endpoints, permissions, pagination and webhook verification.

## Develop Coast

Development uses the **Bun 1.4.5 stable** pinned in `package.json` and CI, PostgreSQL 19, a C++17 compiler and libarchive headers (`g++ libarchive-dev` on Debian; libarchive with Homebrew on macOS). Create a development database, then run:

```sh
bun install --frozen-lockfile
export DATABASE_URL='postgresql://coast:password@localhost:5432/coast'
export COAST_DATA_DIR="$PWD/.data"
bun run db:migrate
bun run dev
```

Open the URL printed by Vite, usually <http://localhost:5173>. The server also listens on network interfaces for LAN testing. Use a development database rather than your deployed installation's data.

Run the local checks with:

```sh
bun run code:style
bun run code:inventory
bun run ui:inventory:check
bun run check
bun run test
bun run build
```

For database regression tests, provide a PostgreSQL account allowed to create disposable databases:

```sh
export TEST_DATABASE_URL='postgresql://postgres:password@localhost:5432/postgres'
bun run test:db
```

The runner creates and removes an isolated database for each suite; it does not run tests against the database named in that URL. Provider fixtures do not establish live-service compatibility.

Administrators can open **Settings → Maintenance → Developer tools → UI reference** (`/settings/ui-reference`) to inspect the shared typography, colors, materials, elements and components, including the material tweaker. **`/settings/ui-reference?section=charts`** contains the non-approved chart exploration with isolated fictional data; its fictional data stays in the preview. See [Chart preview](docs/chart-preview.md), [Contributing](CONTRIBUTING.md) and [Architecture](docs/architecture.md) for development conventions.

Administrators can run bounded local measurements in **Settings → Benchmarking** and compare compatible runs in the saved history. These measure selected database and server workloads, not browser rendering or live playback. The [performance guide](docs/performance.md) documents the shared optimisation patterns, isolated regression harness, measurement limits and runtime diagnostics.

## Project

For bug reports, questions and feature ideas, use [GitHub Issues](https://github.com/tdeverx/coast/issues).

- [Documentation](docs/README.md)
- [Deployment](docs/deployment.md)
- [Release readiness and known gaps](docs/readiness.md)
- [Roadmap](docs/roadmap.md)
- [Contributing](CONTRIBUTING.md)
- [License](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)

Coast is licensed under **AGPL-3.0-only**, and contributions use the same license. Connected services are independent of Coast. Coast is not endorsed or certified by TMDB.
