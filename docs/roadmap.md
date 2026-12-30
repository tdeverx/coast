# Roadmap

Reviewed 30 December 2026 against v0.10. This lists remaining work only, in one place: the order towards 1.0, then what comes after it. An entry is a direction, not a promise of a date or permission to build. Finished work is described in the [documentation](README.md); dated reports keep their own evidence.

## The road to 1.0

1.0 is the release in which the classic interface is gone. In this order:

1. **Statistics, calendar, widgets and a dashboard.**
2. **Challenges, achievements, streaks, recaps and collecting.** Wanted, but it does not block removing the classic interface.
3. **Automations.**
4. **Seasons and holidays.**
5. **Accessibility.** Reduced motion as a plain fade, no glass with the same styling, high contrast, readable colours, keyboard, screen readers, larger text and more time.
6. **Remove the classic interface.** The new one still imports about 15 modules from `src/lib/ui`, and home profiles still use a server route in `(classic)`; those move first. The browse sidebar and artwork reflections go with it.

Before the new interface becomes the default:

- **Themes, then the new interface for everyone.** Two themes, one with glass and one without, each light and dark. The plain one is the default until everything is stable. Then the new interface becomes the default. Today a stored `false` for `newInterface` can mean either "went back on purpose" or "was only granted it"; that has to be told apart first.

Planned for 1.0 beta 2:

- **Smooth everywhere.** Measure every page, transition and sidebar, so glass is only drawn again when it has to be. Known: Safari pauses as a scroll starts, Discover is rough in Firefox, and Zen is unmeasured since its last fix. Glass returns as the default once it holds up. Keep the measurement as a check for every version. See [performance](performance.md).

### Versions

Alpha means features are still going in. Beta starts once they are all in and the new interface is the default. This is a plan and can move. Work on the same part of Coast lands together; none of the smaller entries is approved to build yet.

| Version | Main work | Comes along |
|---|---|---|
| 0.11, alpha | A screen after finishing something, a personal channel, better taste matching that counts every actor | Relevance and repetition on For You; keyboard shortcuts and picture-in-picture for the player; scrubber pictures from what is loaded; saying who a party waits for, and faster jumps |
| 0.12, alpha | Statistics and calendar | Seeing and cancelling your own plans; reactions along the timeline; watching without tracking; episodes as cards; missing episodes and specials; content warnings |
| 0.13, alpha | Widgets and a dashboard | The sidebar, profiles, favourites in your own order, privacy for each profile row, profile pictures |
| 0.14, alpha | Challenges, achievements and recaps; may move to after 1.0 without holding it up | |
| 0.15, alpha | Automations | Jobs in bulk and why one waits; requesting single episodes; access and request identity for managed profiles; public API access per connection; passwords of accounts Coast made in Jellyfin; unmatched titles, missing demand, downloaded subtitles |
| 0.16, alpha | Seasons and holidays | Recent searches and saved filters; Library and Collection together, and why a title is in your Collection; undo and unsaved edits; list descriptions; book clean-up; games in full; a personal title and artwork |
| 0.17, alpha ends | Themes, version numbers, a stable image, exports; then the new interface becomes the default | A clearer first visit; Caps Lock feedback; old settings links |
| 1.0 beta 1 | No new features from here. Accessibility, and tests on real browsers, devices and services | Hardware encoding, larger parties, load with many people |
| 1.0 beta 2 | The smoothness pass, then glass returns as the default | |
| Further betas | Only if needed, for what people run into | Updating on a copy, a fresh installation by someone else, the guide |
| 1.0 release candidate | The classic interface is removed | |
| 1.0 | The same build, once nothing serious turns up | |

## After 1.0

7. **A full phone pass**, with an installable app and browser notifications.
8. **Coastal as a separate UI kit.**

Beside that, without an order:

- A Discord connection, and other Jellyfin and Seerr apps connecting through Coast.
- What changed since your last visit, once versions are steady.
- Parties: voice, sharing transcodes between people, playing together with VRChat.
- Reading: exact editions, author pages and release dates, MOBI and AZW, music while reading, audiobooks beside their words, comics panel by panel.
- At home: a local route, and Coast without internet. Both go with the phone pass.

High priority, planned for 0.11 and not started: a screen after finishing a movie or a show, and a personal channel that replays finished titles like television.

## Suggested for 1.0, not decided

The table above says where each part goes. Whether each gap is built is still open.

- **Close the last gaps to the classic interface.** Each of these is built or deliberately dropped: a statistics page for people and administrators; seeing and cancelling your own plans; ordering favourites; a personal title and artwork; playtime, full cast and other versions of a game; list descriptions, copying a profile link, adding a season by hand, removing many history entries, and filters on friends' activity and notifications. For administrators: cancelling, prioritising and retrying jobs in bulk, stopping viewers of a shared link, unmatched titles, missing demand, downloaded subtitles and benchmarks.
- **Tried for real.** Safari, Firefox and physical phones; Trakt, Steam and Seerr with intentional accounts; signing up by invitation; music from a real server; VRChat players; an iPhone joining a running party. Jumps in a party still take 15 to 20 seconds. Nothing may be cut off on a narrow phone.
- **A proper release.** Versions tagged on GitHub, a stable image beside `preview`, release notes, updates that keep people's data and are tried on a copy, a fresh installation by someone else, an export of a person's own history, ratings and lists, and a guide that describes the new interface.
- Movies and shows, friends, parties and requests carry 1.0. Music, games, books and comics stay marked as experiments and do not hold it up.

## Details for the smaller entries

- Content warnings from Does the Dog Die, with credit, an installation's own key and copies kept for at most 30 days.
- Episodes as cards to swipe between.
- Missing episodes: tell unaired, no source and no TMDB match apart, and keep the exact next episode. Progress and rewatches of their own for specials.
- Books: wrong covers, missing series and ISBNs, chapter files of one audiobook, exact editions. MOBI and AZW need their own review.
- Full cast and crew for games, once a dependable source exists. No matching by name only. See the [research](audits/2026-12-11-game-credits-research.md).
- Managed profiles: music and reading libraries, and their own identity in Seerr. They cannot report problems yet.
- Recent searches, saved filters and lists made together. Undo in more places, and protection for unsaved edits.
- Requesting single episodes. A watch-without-tracking mode.
- A clearer first visit: connected libraries against a personal Collection, and an empty Collection that says what to do.
- Privacy controls on each profile row, and what the marks on a friend's picture mean. Both need design approval.
- An administrator export, separate from backups: chosen data only, signed in again, recorded, expiring, and never keys, passwords or tokens.
- Access for connected services in the public API. More providers (Plex, Emby, Simkl) are a long-term goal.

## Parked

Clubs, group feeds and polls, comic levels from collection to issue ([investigation](audits/2026-10-17-comic-collection-providers.md)), comparing profiles, synchronising a browser with VRChat, and following, user discovery and cross-instance friendships. Direct messages, mentions, mute and block were never decided. Watching what plays in other Jellyfin apps was only kept as a discussion. Lists made together and more providers wait for a decision. Nobody picks these up without being asked.

<a id="performance-follow-up--remaining-acceptance-23-october-2026"></a>

## Acceptance and measurements still open

The identifiers are shared with the [blocker register](audits/2026-10-22-performance-followup/completion/independent/blockers.json). Take up an item only when its input is available, and rerun its regression guard.

| ID | Remaining work | Required input and acceptance |
|---|---|---|
| BLOCK-AUTO-REVIEW-JOBS | Repeated native Jellyfin job load | Explicit authorization for the thirty-job exercise or an isolated provider; verify claim/lease/retry/cancel, throughput and cleanup. |
| BLOCK-DEVICE | Physical-device and assistive-technology checks | Connected device/browser session; touch, keyboard/screen reader, decoder/GPU release and synchronized playback. |
| BLOCK-HOSTED | Coast party and multi-device acceptance | [Hosted crop authorization and real encoder/HLS cleanup now pass](audits/2026-10-25-hosted-companion.md). Remaining: joined Coast party membership/host controls/withdrawal and multi-device synchronization, drift and teardown. [Optional HEVC1080p60 encoder-level failure](audits/2026-10-28-share-destinations.md) also remains; H.26460 passed. |
| BLOCK-COHORT | Missing natural accounts and relationships | Connected Trakt, pending received recommendations, natural playlists, unequal same-user sources, active game playthrough and party sessions; exact paging/privacy/export results. |
| BLOCK-FORMAT | Additional reading formats and linked documents | Actual CB7/CBT/solid archives and provider-linked EPUB/PDF; verify identity/access, decompression peaks and party locations. |
| BOUND-CAPACITY | Deployment capacity and cold/tail measurements | Define target hardware, workload/concurrency and duration; collect attributable startup, tail latency and decoder/GPU evidence. Finite local results already recorded. |

- Shared playback links: real VRChat, AVPro and Quest players over HTTPS, quality changes under contention, and music on target players. See [reusable playback links](synced-experiences.md#reusable-playback-links).
- A second copy of backups on another drive is supported and needs setting up per installation. See [recovery](deployment.md#recovery-verification).
- Dependency advisories, when compatible parent upgrades exist.
- Picture-in-picture signals in browsers: record what is reliable before choosing a design ([Mozilla issue 2065118](https://bugzilla.mozilla.org/show_bug.cgi?id=2065118)).
- Reading delivery and performance research keep their own lists: [reading](audits/2026-10-19-reading-performance/investigation-roadmap.md), [performance checklist](audits/2026-10-17-app-performance/next-investigation-checklist.md).
