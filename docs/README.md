# Coast source of truth

[The complete build brief](brief.md) records the build requirements. Later approved product changes are detailed in [Behaviour](behaviour.md), [Collection and Library](collection.md) and [Design](design.md). The persistent video players and shared audio controls supersede the initial single-player proposal.

## Product and contracts

- [Scope and delivery](scope.md): release boundary and delivery checklist.
- [Behaviour](behaviour.md): tracking, metadata, playback and queue semantics.
- [Canonical domain](domain-model.md): schema, transactions and read models.
- [Collection and Library](collection.md): personal membership, user access, missing demand and Trakt projection.
- [Background catalogue maintenance](catalogue-maintenance.md): missing user-linked TMDB records and shared metadata refresh.
- [Sync conflict repair](sync-review.md): comparison fixes and the approved dev-data repair.
- [Provider boundaries](providers.md): adapter behavior and verification limits.
- [Music](music.md): persisted identities, browsing, listening, audio playback and verification limits.
- [Games](games.md): metadata, shared relationships and private playthrough details.
- [Books and comics](reading.md): shared browsing/tracking, lazy readers, Jellyfin file access, reading parties and acceptance limits.
- [Social target](social.md): first-pass implementation, privacy decisions and limits.
- [Personal taste matches](taste-match.md) defines the intended card score and how to judge changes against a viewer’s own history.
- [Activity analytics](analytics.md) covers administrator access, collection, retention, metric definitions and the widget design references.
- [Future connector contract](connectors.md): proposed HTTP/webhook boundary; not implemented.
- [Design](design.md): inherited visual language and UI composition.
- [Chart preview](chart-preview.md): non-approved chart families, fictional fixtures and preview isolation.
- [Signing in and security](sign-in.md) — ways in, second step, devices, letters and what an older version does not know.
- [Homes](homes.md) — giving a home to someone else, managed profiles that get an account, asking for access, pictures.
- [Synced experiences and invitation onboarding](synced-experiences.md) — experimental playback sessions and initial-import registration.
- [Invitations and experiments](invitations.md): signup links, provisioning, disposable playback and four first passes.
- [Public API](public-api.md): scoped tokens, reads, writes, signed webhooks, pagination and errors.
- [Emails people choose](emails.md): what Coast tells by email, when, the newsletter, and what it never sends.
- [Coast as an app on a device](app.md): installing it, notifications while it is closed, and what is there without a connection.
- [Discord](discord.md): what someone is on, on their Discord profile, and signing in with a linked account.
- [News of the server in another app](server-webhooks.md): the administrators' webhooks for Discord, ntfy, Gotify, Home Assistant and others.

## Operations and development

- [Architecture](architecture.md): domain, database, service boundaries and security.
- [Source organisation](code-organization.md): folder ownership, naming and checks when moving code.
- [Deployment](deployment.md): container, storage, accounts and recovery.
- [Job scheduling and progress](job-scheduling.md): queue priorities, safe resumable imports, schedules and waiting reasons.
- [Performance methods](performance.md): shared optimisation patterns, benchmarks, isolated measurements and acceptance checks.
- [Diagnostic logging](diagnostic-logging.md): safe exports, bounded logs and persistent exit evidence.
- [Verification platform](verification-platform.md): inventories, fixtures and isolated database testing.
- [Experimental features](experimental-features.md): independent gates and preserved data.

## Evidence and roadmap

- [26 November app housekeeping](audits/2026-11-26-app-housekeeping.md) records the latest local snapshot, measurements and verification.
- [October app-wide performance pass](audits/2026-10-17-app-performance/README.md): applied shared repairs, verified results, retained tradeoffs and closeout.
- [Next performance investigation checklist](audits/2026-10-17-app-performance/next-investigation-checklist.md): unchecked areas, unresolved observations, failed methods and acceptance gates.

- [Performance implementation — 3 October](audits/2026-10-03-performance-implementation.md): controlled query/revision measurements, client work and benchmark verification.
- [Frontend performance evidence](audits/2026-10-03-frontend-performance-implementation.md) and [server performance evidence](audits/2026-10-03-server-performance-implementation.md): focused findings and acceptance limits.

- [Open questions](open-questions.md): unresolved product and validation needs.
- [Readiness](readiness.md): evidence, known gaps and post-1.0 work.
- [Audit implementation](audits/2026-10-02-implementation.md): immediate repairs, consolidation, measured query improvements and verification limits.
- [Whole-codebase audit — 2 October 2026](audits/2026-10-02.md): findings, coverage, ownership recommendations and ordered follow-up passes.
- [Roadmap](roadmap.md): the one list of what 1.0 needs and what comes after.
- [Audit follow-up verification](audits/2026-10-02-follow-up.md): retention/recovery, accessibility, playback lifecycle, provider parity and failure remedies.
- [Selected audit follow-ups — 3 October](audits/2026-10-03-selected-follow-ups.md): read-only API, consolidation, accessibility, empty shelves and playback evidence.

Keep the readiness report honest: implementation is not proof of a live provider journey. Dated audits preserve their original evidence; use the performance guide for current working methods.

The [provider jobs implementation audit](audits/2026-10-07-provider-jobs.md) records the Jellyfin inventory fast path, shared scheduling and durable import boundaries.

- [Jellyfin companion updates](jellyfin-companion.md): install, authenticated change-feed contract, targeted jobs and reconciliation/fallback.
