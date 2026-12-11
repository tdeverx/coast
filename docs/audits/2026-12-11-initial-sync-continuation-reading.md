# Initial-sync completion, post-play reads, and conservative reading identity

This is a scoped follow-up to the [backend QA batch](2026-12-11-backend-qa.md) and [PKCE/short-playback batch](2026-12-11-pkce-short-playback.md), on baseline `a83d8e9ca74310d8c2ed176af2d69aa1871e144e`. Their dated evidence is retained unchanged. Later user decisions supersede the earlier pending choices and legacy-token policy; this report does not accept the rest of the Desktop QA handoff.

## Approved behavior now covered

- **T01:** Trakt uses browser PKCE with no legacy device/secret authentication. Migration 0113 disconnects old credentials and cancels pending account reads. It retains Coast watches, provider links, identities, sync-account generation, permissions, and queued outbound intent. Reapplying its statements does not rewrite already-disconnected accounts or mutate retained evidence. Real Trakt application acceptance remains unverified.
- **T02:** Linking queues the selected initial imports even when recurring tracking/list schedules are off. It does not turn schedules on. Generation-bound jobs are permission-checked; deferred/retryable work leaves setup incomplete. Every selected initial job must succeed. Genuinely unmatched records may complete with review evidence. Jellyfin bootstrap propagates deferred outcomes, withholds follow-up scanning until successful completion, and keeps its new-empty-account fast path.
- **J02:** The post-play continuation read uses Progress's episode planner, projecting only the finishing episode as complete. It never persists a watch or changes resume/history/rewatch state. It retains an unavailable immediate next episode instead of skipping to a later playable one, skips specials/season 0, selects the next regular season's first episode, and respects the viewer's rewatch boundary. Current UI animation and real-player handoff acceptance are separate.
- **U14:** Open Library subject lists containing prose/comic ambiguity default to book. Explicit graphic adaptations and unambiguous comic subjects can classify as comic; academic/about-comics evidence remains book. Search and details share the classifier. Refreshes preserve already-saved kind, UUID, identifier rows and reading progress in both directions, with admission against the saved medium. No catalogue-wide reclassification, per-title exception, or manual classification UI was added.
- **Grouped-game shelves:** Ordinary card arrays remove canonical duplicates while concrete lookup identities remain available. Recently added groups concrete editions before counting/paging and uses Steam added dates. This avoids duplicate keyed entries on For You without rewriting ownership, playthrough history, or intentional playlist repeats.

## Verification after the interrupted local session

All database suites used newly created isolated databases through `scripts/test-database.ts`; none targeted the dev fixture or live database. Those databases were dropped after each suite.

- **124 distinct database tests passed:** For You 26, playback generations 25, reading identity/progress 26, reading sync 4, grouped-game shelves 2, synced onboarding 22, initial-import/migration 4, PKCE/token scope 11, direct post-play continuation 4. Repeated runs are not counted again.
- **80 focused unit tests passed** across reading providers, episode continuations, natural-play qualification, and provider contracts.
- **23 audit-register checks passed** after adding this scoped receipt; the previously stale source pins are advanced through their exact predecessor chain.
- The direct post-play suite checks finishing projection, missing-next preservation, regular-season/special behavior, exhausted series, and rewatch selection. Before/after snapshots verify that read paths leave tracking state, watch events and rewatch records untouched.
- The source receipt advances exact existing predecessor pins for the reviewed changes and records new stable migration/test/helper sources. Historical reports and their hashes are preserved. The evolving Next-screen, gesture, frame-animation and preview sources are deliberately not pinned as accepted UI evidence here.
- This is targeted regression verification, not a full-suite, production-build, cross-browser, performance benchmark, real-provider, or deployment acceptance claim.

## Remaining acceptance boundaries

The combined branch still needs its final integrated regression/build/performance checks and UI inventory refresh after the playback UI is stable. Credits/player/next handoff needs a real Jellyfin playback journey; local fixture animation checks do not prove real stream readiness or provider delivery.

Original handoff items remain open where not explicitly covered above: the managed Jellyfin grantable-library/provisioning blocker (J05), authenticated IGDB behavior in the original deployment (I01), the historical Trakt HTTP 422 payload (T03), full encrypted-backup recovery and recovered-app login (U13), request moderation identity/UI (S02), effective privacy presentation (U07), analytics freshness presentation (U10), and the other unaccepted UI/UX findings. New-container storage and DNS64 checks retain the original reports' deployment limits.

No production data, credentials, provider configuration or live account history was changed in this verification pass. No production dependency, commit, push, PR or merge is included.
