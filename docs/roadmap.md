# App follow-up roadmap

Reviewed 26 November 2026 against the current source and implementation reports. This lists remaining work only; implemented features are documented elsewhere, even when not yet published. Parked proposals are not implementation authorization. Fixture coverage does not replace real-provider, deployment or device acceptance.

## Performance and stability — deferred audit coverage

Books/comics delivery has a separate [reading investigation roadmap](audits/2026-10-19-reading-performance/investigation-roadmap.md): session input reuse, versioned manifests, ZIP/TAR ranges, solid RAR/7z costs and companion-side page delivery. These are research/benchmark candidates, not implementation authorization. Loading feedback and the default-on odd-face sanitization preference do not adopt those delivery designs.

The prescribed-method implementation pass and later authorized Activity investigation closed on **19 October 2026**. See the [current handoff](audits/2026-10-17-app-performance/implementation-handoff.md) for applied repairs and exact limits. Resume future work with the [investigation checklist](audits/2026-10-17-app-performance/next-investigation-checklist.md) and [area roadmap](audits/2026-10-17-app-performance/follow-up-roadmap.md): unchecked areas/new observations first, failed methods afterward. Wider acceptance and explicit design deferrals remain; this does not authorize automatic continuation or a new architecture.

## Performance follow-up — remaining acceptance, 23 October 2026

The [current report](audits/2026-10-22-performance-followup/completion/independent/README.md) records implemented repairs, real-data comparisons, the three-account thirty-minute observation, rejected candidates and cleanup. Local acceptance is complete with explicit blockers; full deployment/device acceptance remains open. The identifiers below are shared with the [blocker register](audits/2026-10-22-performance-followup/completion/independent/blockers.json). Resume only the selected item when its input/decision is available; preserve the existing source/runtime/evidence epochs and rerun its relevant regression guard.

| ID | Remaining work | Required input and acceptance |
|---|---|---|
| BLOCK-AUTO-REVIEW-JOBS | Repeated native Jellyfin job load | Explicit authorization for the thirty-job exercise or an isolated provider; verify claim/lease/retry/cancel, throughput and cleanup. |
| BLOCK-DEVICE | Physical-device and assistive-technology checks | Connected device/browser session; touch, keyboard/screen reader, decoder/GPU release and synchronized playback. |
| BLOCK-HOSTED | Coast party and multi-device acceptance | [Hosted crop authorization and real encoder/HLS cleanup now pass](audits/2026-10-25-hosted-companion.md). Remaining: joined Coast party membership/host controls/withdrawal and multi-device synchronization, drift and teardown. [Optional HEVC1080p60 encoder-level failure](audits/2026-10-28-share-destinations.md) also remains; H.26460 passed. |
| BLOCK-COHORT | Missing natural accounts and relationships | Connected Trakt, pending received recommendations, natural playlists, unequal same-user sources, active game playthrough and party sessions; exact paging/privacy/export results. |
| BLOCK-FORMAT | Additional reading formats and linked documents | Actual CB7/CBT/solid archives and provider-linked EPUB/PDF; verify identity/access, decompression peaks and party locations. |
| BOUND-CAPACITY | Deployment capacity and cold/tail measurements | Define target hardware, workload/concurrency and duration; collect attributable startup, tail latency and decoder/GPU evidence. Finite local results already recorded. |

The user selected and the local implementation now verifies [100-job bulk recovery and preview/retention policy](audits/2026-10-23-bulk-recovery-input-retention.md), resolving BLOCK-BULK and BLOCK-POLICY. Existing durable history is preserved. Six independent acceptance boundaries remain above.

Playback Stop semantics are selected and implemented: close immediately, wait for the previous save before starting a successor, and offer Retry after failure. The older PR-02 undecided wording is superseded. Task-history and membership SQL candidates were rejected on measured results; retain the current production query/index pairs unless a new matched comparison wins. This roadmap entry does not authorize provider side effects, retention deletion, a new architecture or automatic recurring audit work.

## Highest priority — recovery, reliable backups and data ownership

- Complete rollout acceptance for the [shared Bun SQL retention repair](audits/2026-10-21-live-freeze/research-followup.md). The user selected 1.4.4 and [source adoption](audits/2026-10-21-live-freeze/runtime-adoption.md) pins the official canary image across Docker/CI. Complete remaining CPU-architecture, actual mixed-workload and deployment checks before rollout; source adoption alone does not update live. Research verifies memory/cache/type/lease behavior; it does not certify elimination of the original VM freeze. Avoid enabling connection lifetime expiry on Bun 1.4.3: real reservation/transaction tests fail.
- Roll out and enable [Coast's built-in scheduled backups](deployment.md#recovery-verification) on the bundled PostgreSQL deployment. Verify the first scheduled capture and rehearse restoring it into an isolated container. The live installation keeps snapshots under its Coast data folder. Track storage capacity, stale backups, and recovery-point and recovery-time targets separately.
- Add an administrator export for explicitly selected installation/user data with reauthentication, authorization, an audit trail, bounded asynchronous generation, private storage, expiration and cancellation. Separate portable data export from disaster-recovery backups; exclude credential keys, passwords, session/API/provider tokens and raw diagnostics from ordinary exports. Define whether any cross-user personal data is included and require an explicit administrator choice.
- Add user self-service exports of their own Collection, lists, ratings, history, progress and account/profile data in documented, versioned portable formats. Scope every query and download to the authenticated user's permitted data; exclude other users' private activity, provider credentials and installation secrets. Test ownership boundaries, revocation, bounded memory/disk usage and expiring downloads. Export enables users to manage their data; deletion/import are separately designed operations.

## Acceptance and reliability

- Strengthen the missing-episode pipeline. Distinguish unaired episodes, released episodes with no stream, and Jellyfin items waiting for a TMDB match. In Progress, preserve the exact next episode and make it clear when availability hides that continuation. Verify that correcting Jellyfin metadata or adding a source restores the right episode without resetting watch history or skipping a gap.
- Improve dedicated tracking for specials. Give Season 0 its own progress and rewatch behaviour, keep special episode history visible, and decide how users can choose where specials belong in a viewing order.

- After the menu rollout, investigate shared material repaint artifacts using a temporary Clear material built and tested one layer at a time. Hovering adjacent Customiser checkboxes or bottom segments can leave sharp rectangular backdrop patches. SVG bypass, border-blend and isolation comparisons did not resolve it; a separate backdrop-plane experiment also failed once glass was restored. All material experiments were reverted at the user's request. Preserve existing materials until the cause and a working fix are verified.

- Real-account provider/social acceptance: Jellyfin video, audio and reading access; Trakt linking, history and live activity; Steam ownership/achievements; Seerr requests, cancellations and partial-season updates. Exercise reconnects/account switching, genuine sync conflicts, privacy and taste results with intentional accounts.
- Validate shared-library onboarding, companion updates and queue recovery under real multi-account load. Measure import throughput, memory and interactive latency; synthetic cache/staging tests do not establish production speed. See [provider job verification limits](audits/2026-10-07-provider-jobs.md).
- Validate playback on physical desktop/mobile devices and multiple party clients, including codecs, autoplay, source transitions, drift, reconnects and HLS outages. Extend representative accessibility checks to real assistive technology.
- Extend the unified context-menu fixture checks to Safari/Firefox and physical touch/assistive devices, real-provider permissions and long-running retained-heap measurements. The [implementation record](audits/2026-10-15-context-menus.md#implementation-follow-up--16-october-2026) separates verified local behavior from those remaining acceptance limits.
- Exercise bundled-volume backup/restore on the intended deployment. Disposable logical database/key recovery does not certify an installation restore.
- Continue measured production performance work: investigate remaining CPU/RAM spikes and long-running heap behavior, browser rendering and decoding, cold-cache/network behavior and background contention. Use the existing benchmark history and [performance methods](performance.md); the local benchmark does not cover these workloads.
- Revisit reviewed transitive dependency advisories when compatible parent upgrades are available; confirm current lockfile paths and reachability before changing dependencies.

### Picture-in-picture detection — discovery

Discovery only: verify reliable PiP enter/leave signals for browser-native Zen/Firefox PiP and standard web PiP in other supported browsers, recording browser/version and native versus API behavior. Show Coast-owned affordances only when an explicit reliable signal exists; keep the native notice and window browser-owned, with no focus/blur heuristics. Use [Mozilla issue 2065118](https://bugzilla.mozilla.org/show_bug.cgi?id=2065118) and [MDN’s exitPictureInPicture reference](https://developer.mozilla.org/en-US/docs/Web/API/Document/exitPictureInPicture) as investigation leads. Record unsupported or missing signals before choosing a design. This entry selects future discovery, with no implementation or new test added.

## Feature permission acceptance

- Verify per-account grants and preferences on the intended deployment, including direct routes, in-flight provider jobs, active sessions and public/share access. Exercise Personalise with the granted, disabled and revoked states. See [Experimental features](experimental-features.md) for the implemented controls.

## Account and invitation follow-ups

- Recipient-bound invites (#17) with email ownership verification before the code can be claimed, plus delivery through a configured mail service.
- Shared Jellyfin and Coast password change and recovery for managed accounts.
- Optional Jellyfin-backed Coast sign-in with explicit session and outage behavior.

## Product and metadata follow-ups

- **Date and time editing — revisit the shared Field interaction.** Keep the working [inventory preview](audits/2026-12-14-ui/INVENTORY-PRESENTATION.md) as the baseline, not the final design. Prototype a more discoverable way to adjust individual date and time parts on desktop and touch without reintroducing a calendar popup or separate one-off controls. Keep direct typing, right-aligned values at rest, and separate Date and Time rows when both are needed. Compare keyboard, touch and screen-reader use; preserve validation and existing form values. No replacement selected yet.

- Comprehensive game cast and crew — partial principal-cast enrichment is implemented in the current gaming work using exact IGDB → Wikidata → IMDb IDs and IMDb → TMDB person IDs. Full cast, crew and role/language provenance remain parked pending a dependable source. No name-only matching. See the [20-game evidence and limitations](audits/2026-12-11-game-credits-research.md).

- Seasonal scheduling. Define the dates, regions and precedence for automatically applying the themes a profile enables in Appearance → Seasonal effects. Profiles can already save a custom mix there.
- New-user Library experience: explain connected libraries versus personal Collection, guide users during initial imports, and make an empty Collection useful without hiding the server catalogue.
- Dynamic For You: refine exact-next-item prioritisation and evaluate relevance, diversity and repetition with real user data. Extend the existing lazy rows and cached provider/taste ranking rather than rebuilding the feed.
- Media detail panels: preserve loaded rows and horizontal/vertical scroll when navigating back. The panel presentation is now standard signed-in navigation, with no experimental or personal toggle.
- Adaptive detail hero alignment: currently left-aligned. Retain the existing center-to-left capability, but revisit the transition's layout and scroll behavior before enabling it again.
- Books/comics: expand real-provider acceptance beyond the verified comic search, verify deployment reader files, and expand author entities and verified book-series navigation (comic volumes now have exact provider groups), provider recommendation sources, trustworthy exact book release dates and operator contact identification for Open Library. Resolve remaining edition/collected-volume/issue identity conflicts with verified evidence, not title matching.
- Comic collection hierarchy — parked: support verified collection → collected volume → original issue navigation, using Harley Quinn: The Animated Series as the acceptance example. GCD's beta v2 reprint/story relationships supply the tested hierarchy, but production API availability and a dependable Comic Vine/Open Library ↔ GCD identity bridge remain unresolved. Do not adopt publication-title matching as the default or infer a parent from similar names. Investigate maintained explicit identifier crosswalks and their actual coverage before choosing an integration; Metron is excluded from the current proposal. Preserve separate issue, collected-publication and edition identities, overlapping memberships and specials. See the [provider investigation](audits/2026-10-17-comic-collection-providers.md). Further integration work is parked at the user's request on 17 October 2026.
- Reading formats: investigate remaining Jellyfin formats (MOBI/AZW/AZW3) and audiobooks with their own capability/dependency review; no formats beyond Jellyfin’s supported list are selected. CBR/CB7/CBT and their archive aliases now use the shared reader. Cross-server and local/server file equivalence needs verified content identity; see [reading boundaries](reading.md).
- Reader/playback convergence: replace the reader's separate controls with the shared media controller and consistent Show UI behavior. Investigate a full-screen reading surface, background music while reading, a Reading/Music controller switch and explicit foreground ownership for party synchronization. Layering and concurrent sessions need design approval before implementation; keep this separate from the approved media-detail parity work.
- External provider connector grants and protocol negotiation for the public API.
- Profile comparison / versus view: parked after the rejected design exploration. Revisit identities, blended backgrounds and per-medium charts only when selected again, with privacy and design approval.

## Small–medium quality-of-life audit — parked

Source audit recorded 5 October 2026. These are proposals, not implementation authorization. Value is rated from 1–5 (5 = broad everyday benefit; 3 = useful occasionally). Size is S (small) or M (medium); size and regression risk are estimates to confirm during implementation. Reuse the existing approved buttons, menus, dialogs and row controls.

| Improvement | Value | Size | Risk |
|---|:---:|:---:|:---:|
| Show the last error for a pending retry alongside its waiting/Developer-mode pause reason in task details; failed-task and last-run error displays already exist. | 5 | S | Low |
| Clear one Library filter without resetting other selections; clearing genre currently drops other filter state. | 4 | S | Low |
| Prevent duplicate list creation by disabling submission while saving and guarding repeated clicks. | 4 | S | Low |
| Protect unsaved profile and metadata dialog edits, matching the protection already present in Settings. | 5 | S | Low |
| Extend Undo to reversible music/game relationship changes, Collection changes and list removal. | 5 | M | Medium |
| Add a search keyboard shortcut using `/`, ignoring typing inside inputs. | 4 | S | Low |
| Offer recent searches, with individual removal and Clear history. | 4 | S | Low |
| Add password visibility and Caps Lock feedback to login, registration and credential forms. | 4 | S | Low |
| Add explicit Copy buttons for invite links, share links and API tokens instead of relying on input selection. | 4 | S | Low |
| Add Library sorting by title, release date, recently added, personal rating and recent activity. | 5 | M | Low |
| Add saved filter presets for frequently used combinations. | 3 | M | Low |
| Fetch search results beyond the current caps in bounded batches. | 4 | M | Medium |
| Add search across the entire friends roster and optional online/active-first sorting. | 4 | M | Low |
| Explain Collection membership in a menu detail: playback, import, list or explicit addition. | 4 | S | Low |
| Expose existing list rename/description commands through the approved list UI. | 4 | S | Low |
| Add drag rearrangement for ordered lists alongside the existing keyboard-accessible move actions. | 3 | M | Medium |
| Add bulk Library/list relationship actions to save, favourite, collect or remove selected items. | 5 | M | Medium |
| Add personal playback queue reorder, remove, clear and Play next using the party queue's existing patterns. | 4 | M | Medium |
| Extend playback shortcuts to seek, mute and fullscreen, respecting party permissions and editable fields. | 5 | S | Medium |
| Remember playback volume per device instead of starting at full volume after remounting. | 4 | S | Low |
| Show the projected finishing time through the existing timeline information. | 3 | S | Low |
| Add optional next-episode autoplay with cancellation, respecting party ownership, availability and progress. | 5 | M | Medium |
| Add a sleep timer for a duration, track or episode, with explicit personal behaviour in parties. | 3 | M | Medium |
| Extend subtitle preferences with size, timing offset and remembered manual choices. | 4 | M | Medium |
| Expose picture-in-picture when supported, maintaining playback through normal navigation. | 3 | M | Medium |
| Add Why this recommendation? using existing taste reasons and confidence in a menu/detail view. | 4 | S | Low |
| Add Not interested and Already seen feedback to influence personal recommendations; friend recommendations already have Dismiss. | 5 | M | Medium |
| Give notifications problem-specific actions: retry transient failures, reconnect accounts or review conflicts directly. | 5 | M | Medium |
| Allow planned items to be rescheduled without cancelling and recreating them. | 4 | M | Low |

### First quality-of-life batch — parked

Parked at the user's request on 14 October 2026. These six proposals have been scoped but are not selected for implementation. Preserve the approved interface and reuse existing controls, mutation helpers, feedback and confirmation methods; no redesign or new dependencies is planned.

1. Job errors: show the last failure for pending retries alongside the waiting or Developer-mode pause reason in existing task details.
2. Library filters: clearing a genre removes only that filter, preserves other selections and resets pagination.
3. List creation: guard repeated submissions and disable the existing Create button while saving.
4. Unsaved edits: protect profile and metadata dialog edits when closing or navigating away, following Settings' confirmation pattern.
5. Undo: reuse the existing Undo notification for reversible music/game relationships, Collection changes and list removal; restore the list position where applicable.
6. Copy buttons: add explicit Copy actions beside invitation links, playback share links and newly generated API tokens, with existing success/error feedback.

Suggested later batch: Library sorting, playback shortcuts and recommendation explanations. The audit's ratings remain estimates; the list-edit row is scoped to its missing UI because server commands already exist.

## Social and shared experiences

- Owner-only profile-row privacy controls and richer friend-avatar meanings require explicit design approval.
- Daily/monthly/yearly recaps; collaborative lists, shared planning/polls, groups and clubs. Challenges, achievements and streaks need a separate product/design pass. See [social roadmap](social.md#roadmap).
- Movie-night recommendation responses, group recommendations and planning/calendar refinement behind its existing switch.
- Wider invitation/onboarding design approval and real-server provisioning acceptance; retain the existing signup and permission-controlled single-use playback links.
- In-session chat/reaction overlays and guest/public party sessions. Ordinary direct messaging, comments/reviews, spoiler protection and mute/block remain undecided, not selected features.

### Unified playback sharing — remaining acceptance

Reusable expiring grants, browser/media resolution, cookie-free HLS resources, per-viewer provider sessions, administrator-controlled personal/shared bitrate limits, durable bitrate handoff and shared-link attribution in Active streams are implemented. See [reusable playback links](synced-experiences.md#reusable-playback-links) for scope, bounds and verification.

- Verify the single copied URL and explicit `?play=1` media selection in actual VRChat/AVPro/Quest over the intended HTTPS proxy, including HEAD probing, seeking, expiry and revocation.
- Exercise active quality changes under real contention and simultaneous seeks; retain duration, audio/video continuity and independent player control. Browser feasibility is evidence for the approach, not native-client certification.
- Verify music-track HLS and bitrate changes on actual target players, including pause/resume and long buffers.
- Measure address/user-agent lease merging/splitting with real worlds; retain estimated labels and avoid claiming unique people or VRChat usernames.
- Evaluate budget margins and configurable quality/concurrency bounds from measured deployments. Negotiated bitrate targets are not exact instantaneous byte limits. Browser ↔ game synchronization remains out of v1.

### Browser ↔ VRChat playback sync — investigation needed, parked

Investigate optional two-way synchronization separately from sharing the media URL. VRChat must retain working play/pause/seek controls; browser-only control or inferring player state from buffered segment requests is insufficient. Establish a feasible world/client integration, separate viewing/control permissions, timeline authority and handoff, command ordering, drift correction, feedback-loop prevention and reconnect behavior. Account for external request limits and validate real clients before choosing an approach. This is not part of v1 and does not authorize implementation.

## Profiles and playback without personal tracking

- **Home profiles** is an opt-in account experiment. It includes the profile picker, managed profiles with verified Jellyfin video library grants, parental controls, account images and optional PINs. Each profile manages itself from the shared panel. A managed profile keeps its own progress in Coast and can claim an independent Coast account with its existing identity and activity.
- Existing Coast members can sign in to join a home and choose whether to set a PIN for opening their linked profile there. Without one, anyone using the home can open it. They keep their own library access, history, progress, recommendations and provider connections. Either account can revoke the link.
- Managed profiles use the invite provisioning pipeline to create their own Jellyfin user and play through that user’s connection. Owners and administrators share the scoped household editor. Coast checks library membership, access hours, tags and owner capabilities before serving content.
- Link the provisioned Jellyfin identity to Seerr with owner-scoped request permissions and quotas.
- Let an owner hand over a home to a linked Coast member. The previous owner stays as a linked profile. Managed profiles cannot own a home.
- Let an owner promote a managed profile to a Coast account that stays in the home.
- Extend managed library grants to music and reading when Coast has provider evidence for per-library membership in those media.
- Add a watch-without-tracking mode that omits personal progress, watched history and recommendation activity and exports. Temporary playback sessions remain necessary to serve and control playback.

General monitoring of other Jellyfin clients remains a separate discussion. Other clients can use the guest account with normal reporting, but a configured guest account does not restore accurate playback visibility when a client disables reports. Server-side HTTP/FFmpeg monitoring can observe delivery activity, not reliably infer actual viewing, pause state or completion. No monitoring plugin implementation is selected by this roadmap entry.


## Implementation records

Completed work belongs in the [selected audit report](audits/2026-10-03-selected-follow-ups.md), [performance implementation](audits/2026-10-03-performance-implementation.md), [provider jobs report](audits/2026-10-07-provider-jobs.md), [reading guide](reading.md) and [public API guide](public-api.md). Current switches and availability are documented in [experimental features](experimental-features.md). Historical reports retain their dated evidence and limits; they are not an active backlog.
