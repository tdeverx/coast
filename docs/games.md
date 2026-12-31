# Games backend

The games backend stores concrete game metadata, playthroughs and sessions under shared work identities. Games share Collected, saved-for-later, favourites, ratings, lists and queue relationships with other works. Collection follows signed-in profile visibility; session details and notes remain private to their owner. The latest playthrough determines current activity without deleting earlier runs. Games reuse Coast’s existing library cards, filters, overview panels, menus and dialogs. IGDB provides remote game search, details and catalog import. Configure it in Settings → Integrations, then open Games from Library or Search under the experimental feature gate.

All endpoints require an authenticated Coast session. Writes use the existing same-origin checks and bounded JSON request reader.

| Endpoint | Behavior |
| --- | --- |
| `GET /api/v1/games/igdb/search?instanceId=UUID&q=title&page=1` | Search IGDB; 60 results per page, with a hasMore indicator. |
| `GET /api/v1/games/igdb/:externalId?instanceId=UUID` | Fetch game metadata from IGDB without importing it. |
| `POST /api/v1/games/import` | Import or refresh an IGDB game using instanceId and externalId. |
| `GET /api/v1/games?q=title&page=1` | Search the local game catalog; 60 games per page. |
| `POST /api/v1/games` | Create a game with title, overview, releaseDate, platforms, genres, developers, publishers and provider identities. |
| `GET /api/v1/games/:id` | Metadata, identities and the current user's latest 60 playthroughs. |
| `GET /api/v1/games/:id?version=UUID` | Shared game presentation with that concrete version's private playthroughs and Steam facts. |
| `GET /api/v1/games/:id/versions?instanceId=UUID&features=true` | Cached IGDB editions and verified ports, with optional edition differences. Does not import them. Without `instanceId` it asks the linked server Coast would pick itself, and says in `source` which one that was. |
| `POST /api/v1/games/:id/playthroughs` | Create a playthrough with optional platform, repeat flag and initial planned/in-progress status. |
| `GET /api/v1/game-playthroughs/:id?page=1` | Owned playthrough, total minutes played and paginated sessions. |
| `PATCH /api/v1/game-playthroughs/:id` | Set status and/or progressPercent (0–100). |
| `POST /api/v1/game-playthroughs/:id/sessions` | Log a dated play session with id, minutesPlayed and optional note. |

## IGDB configuration

IGDB requires a [Twitch application client ID and client secret](https://api-docs.igdb.com/#getting-started). An administrator adds IGDB in Settings → Integrations and enters the Twitch client ID and client secret in the existing integration dialog. The same configuration is available through `POST /api/v1/providers` with this JSON:

```json
{
  "provider": "igdb",
  "name": "IGDB",
  "clientId": "YOUR_TWITCH_CLIENT_ID",
  "clientSecret": "YOUR_TWITCH_CLIENT_SECRET"
}
```

Use an authenticated, same-origin request; do not put credentials in source files or query strings. The response includes the instance ID but no credentials. Updating the same instance uses its id; omitted application credentials retain the stored values. Both credentials are required on first setup. Coast verifies app authentication and an IGDB metadata request before saving, so failure leaves any existing configuration intact.

Credentials use Coast's encrypted store. [Twitch app tokens](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/#client-credentials-grant-flow) are obtained server-side, cached in memory and renewed before expiry or once after HTTP 401. IGDB and Twitch requests use fixed HTTPS origins and Coast's transport limits. Requests share a conservative lane per Twitch client ID; 429 responses surface an actionable error instead of being retried repeatedly. Disabled integrations are checked before each call, including when an app token is cached. Rotating credentials invalidates the cached adapter.

Search and details expose normalized title, summary, first release date, cover/backdrop artwork, platforms, game genres, developers and publishers. Artwork URLs are derived from validated IGDB image IDs. Missing dates remain unknown. The provider is metadata-only: it does not import an owned library, playtime, achievements or account history.

Metadata import alone does not add a game to personal Collection or establish installation. Games without an availability-capable source remain Unknown, including games marked Collected.

Import fetches metadata before opening a transaction. Concurrent imports of the same IGDB ID produce one game. Importing again refreshes provider metadata while preserving the Coast game ID, playthroughs and sessions. Existing local metadata for an explicitly matching IGDB identity is replaced by the imported fields. Provider failures leave local records intact.

Provider identities use `{ provider, externalId }`; each provider/ID pair identifies at most one game. Conflicts roll back creation rather than leaving an incomplete catalog entry.

Statuses are planned, in-progress, paused, completed and dropped. A play session moves a planned playthrough to in-progress. Paused, completed or dropped playthroughs must be resumed before adding a session. Percentage is user-supplied progress, independent of total minutes, and reaching 100% does not automatically mark completion. Completing sets completedAt; reopening clears it without removing play history. Replays create a separate playthrough with repeat set to true.

Session IDs are caller-generated UUIDs. Repeating the same ID and payload returns the existing session, even after completion; changing its payload returns 409. Minutes are whole numbers from 1 to 1,440 per session; playedAt must be an ISO timestamp in the past. There is no game time estimate derived from runtime, and game genres and totals do not enter Film & TV statistics.

Run `bun test tests/games.test.ts` for validation checks. Run `TEST_DATABASE_URL=... bun test tests/games-db.test.ts` against a disposable PostgreSQL database for identity rollback, concurrent retry safety, ownership, completion and replay isolation. The database suite applies migrations and cleans its uniquely named fixtures.

`tests/igdb.test.ts` covers adapter validation, mapping, authentication caching, query escaping, 401 renewal and error handling. `TEST_DATABASE_URL=... bun test tests/igdb-api-db.test.ts` exercises the API, encrypted configuration, credential rotation, disabled integrations and concurrent imports against PostgreSQL with mocked Twitch/IGDB responses. No live credentials have been verified.

## Games interface

Library → Games opens the saved catalog; Discover searches the selected IGDB integration. Existing media cards open a preview, and Add game imports the selected metadata and opens its saved details. Local catalog and IGDB searches use bounded pagination. The Games link in Search opens discovery directly.

Saved details reuse the existing overview panels and tracking dialogs. Start playthrough chooses a platform and optional replay flag. Log a play session records dated minutes and an optional note. Game actions supports progress/status edits, completion/unfinished, pause/drop and metadata refresh. A playthrough selector keeps replay histories separate, and session tables use existing pagination. Metadata-only IGDB integrations do not appear as personal account connections.

Browser verification used a disposable PostgreSQL database with mocked Twitch/IGDB responses and artwork; real credentials remain unverified.

## Game groups and versions

Verified IGDB editions and ports, plus Steam playtests with an explicit parent AppID, share one catalogue card. Remakes, remasters, DLC, expansions and bundles stay separate. Names are never used to guess a relationship. Older untyped parent links stay separate until refreshed and verified. Conflicting identities or relationships are retained for review rather than merged.

Each concrete game keeps its Coast ID, external IDs, playthroughs, sessions, platform and Steam ownership/playtime/achievements. The group root holds favourites, saved status, Collected, ratings and queue membership. Linking existing records combines shared flags, retains the most recently updated rating (the root wins a timestamp tie), and preserves surviving list entry IDs and order. Normal lists collapse grouped duplicates to their first occurrence (position, added time, then ID); playlists retain intentional repeats. Clearing a shared flag or rating through any version clears the group's value. Progress cards still open the exact version and playthrough that generated them.

Grouping is applied before local filtering, totals and pagination. Searching an edition title finds its main card. Provider search/discovery and shared Collection/list hydration use the same root presentation. Artwork and platforms come from the group, while concrete version access remains checked against the viewer's connected Steam account. Owning a playtest never establishes ownership of its parent game. Steam ownership is not evidence of installation or launchability.

Details choose an explicit version first, otherwise the most recently played owned Steam version, another owned version, then the base game. Version and Platform live under Manage in the shared context menu, after Select multiple when available. Check in is the primary hero/menu action; card navigation uses the shared arrow. Mark as played offers Now, On release date when known and released, and Choose date; Start replay offers Now and Choose date. Replay creates a new private playthrough and retains earlier completions and sessions. Concurrent retries do not create duplicate completed plays or active replays. Playback time is never invented by marking a game played. Tracking and History retain explicit playthrough/session controls under Manage, following the movie/show menu structure. Screenshots and age certificates come from IGDB; completion estimates are optional.

The shared media gallery is also available in movie, show, season, episode, music and reading detail compositions. Videos is selected by default; the only other tab is Images. Both use the shared MediaCard and Shelf loading, edges, hover and full collection grid. Captions are hidden; primary controls use image and play icons. Artwork filters reuse the standard artwork labels, including Backdrop. Image cards open the original image directly. [IGDB game videos](https://api-docs.igdb.com/#game-video) provide YouTube IDs; cards show their thumbnails and link to YouTube. Steam videos retain their supplied direct video links. Coast does not embed, download or transcode trailers.

Game galleries expose IGDB artworks, screenshots, covers, regional covers, separate logos and videos, plus the Steam library assets and store media actually returned by Steam. Textless backgrounds take priority; otherwise the first provider-ordered screenshot is used. No popularity rank is invented. Portrait cards use posters and landscape cards use backdrops. Game logos use the existing transparent-pixel trimming routine with a separate bounded cache; originals stay unchanged. Public image relaying accepts only the fixed IGDB and Steam logo CDN paths.

Asset context menus support exact profile pictures/backgrounds and admin artwork changes for the current title or its actual parents. The server rechecks asset membership, title ancestry and permissions. Profile copies are bounded raster images in the existing avatar storage/retention system. Admin overrides use canonical work IDs and apply across media types without replacing unrelated metadata or artwork slots.

The approved `steam-user` dependency reads public appinfo directly through an anonymous Steam connection. [SteamDB calls this PICS](https://steamdb.info/faq/#pics), the Product Info Cache Server. Requests are serialized in batches of at most 50, time out after 20 seconds and disconnect after 60 idle seconds. There are no Steam login credentials, ticket files, subscriptions or full appinfo cache. The background `steam.appinfo` task stores public metadata in PostgreSQL, with seven-day freshness for resolved entries and one-day retries for unknown or unresolved entries. Source/account generation checks prevent a disabled or replaced connection from publishing stale work.

Ownership imports finish independently of optional metadata work. Existing IGDB games backfill grouping and rich detail fields in checkpointed batches of 100; Steam identity enrichment remains bounded at 500 candidates. Missing or conflicting entries defer individually for a day. Version listings share a 30-minute cache, edition differences load when the selector opens, and provider requests do not run per card. All of this remains under the existing gaming feature permission.

Verification: `tests/game-groups-db.test.ts` covers shared-state consolidation, preserved concrete histories, grouped search/progress, ports/playtests, conflict rejection and untyped legacy links. `tests/steam-pics.test.ts` covers anonymous read serialization, validation, token-denied results and reconnection. Public playtest parent lookups were also checked under Bun on the host and in the production container image; no live account history was changed. Local browser checks use synthetic account data. Real authenticated IGDB catalogue responses remain an external check.

## Rich details

The hero uses the existing metadata read. Additional rows load independently as they approach the viewport. IGDB enrichment supplies company metadata, language support by audio/interface/subtitle type, platform-specific multiplayer modes and player limits, regional releases, engines, franchises, collections, themes, keywords, alternative names, storyline, websites, external service IDs, awards and related games. Remakes, remasters, DLC, expansions and bundles remain separate related titles. Optional award failures retain the remaining data and retry later. Public snapshots are shared between users; private Steam achievement progress and playthroughs are scoped to the viewer; public achievement definitions are shared.

Steam reviews use the public [IUserReviewsService](https://partner.steamgames.com/doc/webapi/IUserReviewsService), collect up to 60 English reviews in the background and retain recommended/not-recommended semantics, source dates and first-page totals. The review endpoint pages through that stored snapshot in groups of 20; it never waits for Steam. Review bodies are omitted from the hero payload. Snapshots refresh daily and retain previous successful data on failure. Reviews, community ratings and completion estimates reuse the shared detail rows and insight panels. Media uses the same responsive landscape card dimensions as Progress; selecting posters uses the standard portrait size.

| Endpoint | Behavior |
| --- | --- |
| `GET /api/v1/games/:id/insights?version=UUID` | Stored enrichment, cast and related titles. |
| `POST /api/v1/games/:id/achievements/:achievementId` | Per-user manual unlock/lock state, or null to clear it; never exports to Steam. |
| `GET /api/v1/games/:id/reviews?version=UUID&cursor=*` | A page of public Steam reviews for the selected version, falling back to its parent. |
| `GET /api/v1/games/:id/achievements?version=UUID&page=1&state=all` | Viewer-only achievement progress; locked hidden details stay concealed. |
| `GET /api/v1/games/igdb/:externalId/insights?instanceId=UUID` | Stored enrichment and cast for an already-known IGDB identity; no request-time provider work. |
| `GET /api/v1/games/igdb/:externalId/reviews?instanceId=UUID&cursor=*` | Stored English review pages for an already-known IGDB identity. |

Enrichment refreshes in the checkpointed metadata worker after seven days; detail enrichment reads use stored data. Optional partial results retry after one hour. Fixed-origin provider reads use bounded responses, shared caches, cancellation and concurrent-request limits. A failed refresh retains the last successful enrichment snapshot. `catalogue_facts` is always a JSON object, which the database checks: added to anything else, new facts would make a list that grows with every refresh and in which no `checkedAt` is found, so the game would be due every time. Tests cover partial provider outages, version deduplication, feature boundaries and private achievement visibility. Public Steam reviews were checked directly; authenticated IGDB enrichment remains unverified in this session. Partial cast enrichment now runs as a separate shared `igdb.game-credits` job. It resolves an exact IGDB game ID through Wikidata to one IMDb title ID, streams the official free `title.principals` and `name.basics` datasets, and stores people, character credits, public person profiles/filmographies and identifiers in PostgreSQL. Only actor/actress principal credits are imported; this is not comprehensive cast coverage. A title/person pair is stored once and repeated roles are combined. Bulk scans finish before replacing a snapshot, preserve the previous snapshot on failure, and are checkpointed and bounded. Weekly dataset refreshes are shared across users; newly identified games can backfill after the daily cooldown.

TMDB matching uses the IMDb person ID with `/find`, deduplicates returned IDs, and accepts exactly one distinct result. Zero/multiple results remain unresolved; names never establish identity. Stored identities can open immediately without a live TMDB request; the worker later fills biography, birth details, aliases, website/social links and filmography. Conflicting profile/IMDb identities remain unresolved. Person pages reuse the circular MediaCard without a link, caption or actions, hero metadata typography, and the shared portrait-colour sampler. Name and source links sit below the portrait. Insights shares the About/Details naming across all mediums; occupation and birth facts live in Details. Overview and Statistics tabs separate the profile from medium/genre donut charts. Counts deduplicate titles and editions, and genres count each title once per genre. TMDB combined credits use cached movie/TV genre dictionaries rather than requesting every title. Game-card primary actions open details with an arrow; check-in remains in the detail view and menu. General card captions show one unambiguous recorded collection or franchise, never platform/ownership/version text; contextual credit captions retain the character or role. Series names remain plain until there is an appropriate in-app collection destination. The sampler uses its own canonical CORS cache key. Resolved people link into the normal person view; unresolved credits retain their IMDb source link. Person credits combine games and screen titles under All/Movies/Shows/Games while respecting the viewer's feature and availability permissions. The job is scheduled from the configured IGDB integration without requiring a personal IGDB connection.

The [20-game investigation](audits/2026-12-11-game-credits-research.md) records public identity evidence and the limitations of principal-only coverage. The authenticated TMDB `/find` transport is fixture-tested; live authenticated matching remains unverified in this session. IMDb's free datasets carry their own [non-commercial dataset terms](https://developer.imdb.com/non-commercial-datasets/); software licensing does not replace those data terms.

Reviews and insight cards retain the shared material's fill, stroke and lighting with backdrop optics disabled. They use the media-card hover, and the same card is promoted for expansion. Its shelf slot, minimum height and scroll position are retained; typography and padding stay unchanged. The expanded backdrop blurs details without adding tint, blocks background scrolling, and supports click-outside or Escape to close. Segment-specific panel heights reset when switching views.

### Housekeeping verification follow-up

Expansion is created on first use; closed review/insight cards have no promotion resize observer or scroll listeners. Review and insight copy use the same available-height resize observer during both expand and compress. The observer runs only during the transition, caches line height and writes its line limit only when the available line count changes. Interrupted closes can reopen without losing the card or its shelf slot. The same shared cards serve screen, game, music and reading insight compositions; review sources use the shared review component where reviews exist. The UI reference includes rated, spoiler and recommended variants within the owning detail-rows preview.

The publication regression uses 501 candidate games: 500 valid identities update in six statements while the changed identity keeps its previous credits. The isolated measured run took 48ms including verification; this is fixture evidence, not a production-import latency guarantee. A synthetic 1,048,577-row gzip scan retained one matching row in 87ms with a maximum observed 8.8ms timer gap on the local host. Real dataset transfer/decompression depends on network and data. Two public TMDB person pages supplied factual dev preview metadata because the disposable TMDB API connection returned HTTP 401; no live credential or watch history was copied or modified. These public-page fixtures do not validate the authenticated background enrichment.


### Detail presentation follow-up

Row artwork reflections are registered through shared Shelf context by MediaCard identity, including custom gallery renderers. Gallery cards provide the same row items used by reflection columns and scrolling; source artwork is drawn once and shares the existing layer blur. Shared row card widths increased slightly across orientations. Contextual game captions retain roles/characters, while generic cards omit platform/version/ownership text.

Characters and Companies no longer have their own rows. Company roles and source links live in Details. Achievements retain insight-style cards with a 112px source icon beside the title and description, and glass context menus. Icon frames reuse glass lighting/strokes with optics and tint disabled; their inset and inner radius follow the outer card corners. The icon keeps its independent hover scale and participates in row reflections. Compact cards fit the icon with an 8px inset; locked copy unblurs on expansion. The card omits state/date footer labels; segments, content blur and the menu communicate state. All/Unlocked/Locked/Hidden segments use server counts to disable confirmed-empty choices. Public definitions can be viewed without a linked Steam account; manual tracking starts locked when no personal state has been recorded. Steam-secret definitions remain separate from ordinary locked achievements. Manual unlock/lock state is stored per Coast user, independently of imported Steam observations, and can be cleared. Repeated unlock requests retain the original manual unlock timestamp. No manual action is exported to Steam.

The disposable dev preview includes 78 real Witcher 3 public achievement definitions with colour and locked icons, plus public TMDB metadata/artwork/cast for Arrival and Severance. No user unlocks, watches or playback progress were fabricated. Live authenticated metadata enrichment remains unverified because the disposable API fixture returns 401.

Shared detail compositions keep playable children (episodes, issues, tracks or albums) first, followed by Credits, Reviews, Insights and Media when present. Medium-specific rows such as Achievements or Editions follow, then Related titles, with Activity last. Game resources retain an unconfirmed loading state until their first response and replace their request ownership when the title, version or viewer changes.

Activity and Planning keep their original concrete work IDs when joining canonical game cards. The same indexed hydration preserves edition references in notifications, recommendations, check-ins and profile artwork without extra per-item reads. Group Activity includes its editions. Game Activity uses landscape backdrops in both row and full-grid views. Playthrough navigation lets the selected playthrough determine its concrete version, avoiding stale edition parameters after completion or replay.

Game artwork remains coloured when the viewer has Collected the canonical game or owns it through a connected Steam account. Collected affects this visual treatment independently of source availability. Group consolidation removes duplicate canonical entries only from normal lists, retaining the first entry ID/date and relative order; only affected lists have positions compacted.
