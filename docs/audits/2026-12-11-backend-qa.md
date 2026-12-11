# Backend QA follow-up

Source baseline: `a83d8e9ca74310d8c2ed176af2d69aa1871e144e` (merged PR #131). Input: the Desktop QA handoff ZIP. Its PR supplement reviewed an earlier PR head; its normal-list duplication finding R131-01 was already fixed before merge. This follow-up does not mark the full handoff accepted.

## Implemented backend scope

| Finding | Change | Verification and boundary |
| --- | --- | --- |
| J06 | Full Jellyfin scans defer transient reading-metadata failures into deduplicated, generation-bound, file-specific delta jobs. Existing exact files avoid unnecessary edition requests. Changed files with uncertain identities retain their mapping but become nonplayable until verification. Metadata errors identify Open Library or Comic Vine, rather than alleging a Jellyfin disconnect. | Mixed-medium scans continue, cursor/recovery tests pass, repeated outages queue one retry, successful retries restore access, and no reading progress is invented. Targeted retries retain normal queue backoff and failures. HTTP 404 and identity conflicts retain existing skip/hold semantics. Database, lease and programming errors are not swallowed. |
| D01 | An otherwise empty PostgreSQL mount with an empty real `lost+found` uses `postgres/17/` without deleting the filesystem recovery directory. | Shell fixtures cover recovered files, unknown data, partial clusters, symlinks, upgrades, and legacy/versioned paths. The actual Linux PostgreSQL 17 initializer succeeds using the selected child directory, with restart path retained. No production volume was modified; a new managed-ext4-volume deployment has not been repeated. |
| U13 | Document explicit UTF-8 restore targets; disposable test/recovery databases use `template0` and UTF-8 rather than inheriting SQL_ASCII. | Logical dump/restore passes on a disposable server initialized with SQL_ASCII defaults. Unicode account metadata and title, watch history, credential-key recovery, missing-key rejection and pending work survive. The full encrypted backup archive and recovered-app login journey remain separate acceptance work. |
| U08 | Completing or cancelling a plan atomically cancels that user's pending/failed reminder jobs and resolves their task-failure notices. | Ownership rejection, repeated cancellation, completion, unrelated plans/jobs/users and no reminder delivery for finished plans are tested. Already delivered notifications are not retracted. |
| R131-02 | Shared game-graph locking applies only to game IDs. | Under a held exclusive grouping lock, nongame resolution completes while game writes remain blocked. Existing grouping, normal-list deduplication, playlist repeats and concrete-history regressions pass. No production latency percentile is claimed. |
| I01 | Recognize the standardized `64:ff9b::/96` DNS64 prefix by validating its embedded IPv4 destination. | Public targets pass; translated private, loopback, link-local, metadata, shared, documentation and multicast targets remain blocked, including with LAN approval. Other translation prefixes remain blocked. The current disposable container returned only public IPv4 records for Twitch/IGDB, so the original environment response was not reproduced and authenticated IGDB acceptance remains open. |

DNS64 reference: [RFC 6052](https://www.rfc-editor.org/rfc/rfc6052), including its well-known prefix and embedded-address layout. This change does not grant access to translated nonpublic destinations.

## Verification

- Full default suite: 1,430 passed, 1,044 environment-gated skips, zero failures. Database acceptance is reported separately.
- 42 distinct targeted database tests passed across reading sync, Jellyfin recovery/companion, planning, game contention/grouping/lists, and platform auth/queue suites. Repeated runs are not counted again.
- Type checking: zero errors/warnings. Production build, code inventory (no unused modules), source style and diff whitespace checks passed.
- PostgreSQL 17.12 logical recovery drill passed using a SQL_ASCII-hosted server with explicitly UTF-8 source and destination databases. Account, metadata, history, credential-key and pending-work checks passed.
- Actual Linux PostgreSQL initialization passed in the selected child path with the empty recovery directory retained.
- The disposable test container had only its administrative database left after suite cleanup, then was stopped and automatically removed. No live Coast data or container was changed.

## Decisions and remaining work

- J01: awaiting the user's short-video qualification threshold. Keep naturally played time and 90% watched completion separate; seeking must not qualify a session.
- T01: awaiting the user's choice about PKCE for new connections. [Current Trakt documentation](https://developer.trakt.tv/docs/pkce) recommends a redirect flow without a client secret. Coast currently uses device codes. Existing connections must remain usable.
- T02: importing once when linking and enabling recurring scheduled imports are distinct consent decisions; do not silently enable a server-wide schedule.
- J02: adjacent episode playback and global unwatched backlog selection need an explicit behavior decision. Countdown/cancel presentation is UI work.
- J05: successful owner playback does not establish verified, fresh, grantable library census or provisioning authority. The observed household setup blocker remains open; do not relax grants to make its UI succeed.
- T03: the historic Trakt HTTP 422 payload is unavailable. Do not invent its cause or retry a rejected payload indefinitely. Local completion must remain independent of delivery.
- S02: the backend already supports explicit request-ID moderation with mapped Seerr permissions. Connecting another member's visible request to those actions needs a request-identity/UI pass; do not expose ambiguous same-title requests wholesale.
- U07: the effective audience is Friends; the editor's shallow nested-preference merge can replace that default with an incomplete social object. Correct the displayed effective preference in the UI/data pass without changing privacy policy.
- U14: subject tags currently drive book/comic classification; stronger identity evidence and an explicit override need policy and UI decisions.
- U10: the handoff confirmed eventual analytics rollup correctness, not lost searches. Freshness presentation remains UI work; no synchronous report rebuild was added.

All remaining handoff findings remain open for their own backend investigation or UI/UX pass. No new dependency, schema migration, live-data change, commit, push or PR is included in this work so far. Historical audit receipts are retained; the accompanying source receipt advances only this reviewed scope.
