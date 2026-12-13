# Job throughput investigation

The original benchmarks used PR #132 at `57cb0b24`. The local sync work now sits on PR #133 at `a3bd9079`. No performance branch has been published or deployed. The UI audit backlog remains open.

## Validation after the runtime upgrade

Bun 1.4.5 and PostgreSQL 19.0 ran the import fixtures serially with two CPUs and a 1,536 MiB database limit. All 20 cases in the table below retained their earlier SQL counts on two runs. The separate Trakt collection fixture measured 30 calls for 40 initial entries, 2 for an unchanged repeat, 16 for one removal and 19 for one addition. These counts cover that fixture only. The full-account and resource-scaling results farther down are historical.

- The upgrade test applied main's migrations through `0114_notification_source_guard`, inserted a watch, then ran the new migrations twice. Only `0115_sync_hashes` applied, the watch survived and the notification guard still handled a malformed source key.
- Fresh databases, logical backup and restore, and encrypted backup recovery passed. JSON-looking strings now bind explicitly as text before conversion to JSONB in the shared column codec. The scalar round-trip and legacy grant checks passed.
- Across the initial run and focused reruns, 1,014 database checks passed in 144 test files. Time-sensitive analytics checks passed when the app and database shared the same clock. Import validation excludes provider exports and uses isolated fixtures. No live sync or full-account replay was performed in this upgrade pass.

## Findings and current implementation

1. **TMDB GETs can start whenever a slot is free**, up to eight in flight and 40 starts per rolling second per origin per Coast process. Coast counts starts at dispatch after asynchronous policy and DNS checks. A 429 can impose a longer cooldown. Other providers and mutations keep their existing pacing. The [earlier eight-read test](real-tmdb-production-pacing.json) measured the original 250 ms spacing.
2. **Trakt can repeat already useful work.** The committed baseline uses global activity for non-history categories and can discard an entire history census before applying positive observations. The local candidate now uses category-specific stamps where all required fields exist, retaining the global fallback and rewatch fence. History retains fetched positives when its activity changes, then requires a new complete, stable census before removal or completion. Confirmed exact history links can be acknowledged in bounded batches without repeating ordinary matching/reconciliation. Regression tests cover these cases; real list mutation and export validation remains outstanding.
3. **The queue and connection pool must be sized together.** The real queue framework improves for independent accounts up to roughly six workers in the tested workload. Eight gives little extra throughput and substantially increases foreground SQL latency. Ten and twelve workers starve the ten-session application pool in all three independent-account runs. Each running job reserves a connection for advisory locking, then needs capacity for its actual work. This is pool starvation, not evidence of a PostgreSQL deadlock.
4. **Increasing workers does not parallelise one account.** Account-lane ordering correctly keeps the single-account fixture at one active job. Extra workers mostly poll and consume CPU. Provider request scheduling and repeated work must be improved before raising global worker counts.
5. **Local history sorting is not the main bottleneck.** Compaction and sorting of 20,000 generated history records took 13.7–19.5 ms. The million-row streamed IMDb fixture took 332–335 ms, including on-demand fixture generation/compression, decompression and filtering. These isolated CPU tasks do not explain a multi-minute import.
6. **Live observations agree that waiting matters, but need attribution.** TMDB's median request duration was 280 ms with 221 ms median queue wait; Trakt was 522 ms with 234 ms wait; IGDB was 701 ms with 260 ms wait. Medians cannot be subtracted into a per-request timing breakdown. There were 3,083 TMDB 404s among 14,345 calls; the privacy-preserving logs do not identify endpoints, so duplicate misses and negative-cache benefit remain unproven. One Jellyfin sync encountered a 15-second provider timeout; this does not establish that ordinary live polling is slow.

## Import batching across integrations

Jellyfin, Steam and Seerr now resolve a page of identities together, compare the relevant fields, then write compatible changes in groups. Shared catalogue work is separate from account access and playback. Jellyfin checks a presentation fingerprint for unchanged video metadata. Playback uses per-account receipts, and reading checks exact file versions and identifiers. A catalogue match never grants access on its own.

The grouped path handles unambiguous records. Missing metadata, conflicting identities, rewatches and competing local changes can require individual resolution. An interrupted inventory cannot establish absence. Steam retains the census across job yields. Jellyfin updates season and series totals together, while each watch retains its own event and link.

### Database fixture results

These are Drizzle statements counted by [the fixture logger](../../../tests/support/import-cost.ts) on local PostgreSQL, with serial test runs, two CPUs and a 1,536 MiB container limit. They include queries issued through the transaction logger. They exclude raw driver calls, database internals and network requests. The counts measure the indicated import operation, so they are separate from the scheduled Trakt replay below. The tests also check the saved state and enforce budgets with room for small changes.

| Fixture | Earlier calls | Current calls |
| --- | ---: | ---: |
| Jellyfin, 40 first movie mappings against existing catalogue entries | 484* | 15 |
| Same library page again | 443 | 5 |
| 40 empty playback baselines | 815 | 20 |
| Same user page again | 54 | 15 |
| 40 first watches after baseline | 1,695* | 23 |
| 40 favourites added or removed, per operation | 775* | 20 |
| 40 resume positions added or edited, per operation | 1,335* | 22 |
| 40 resume positions cleared | 1,298* | 22 |
| One runtime changed on the 40-item page | — | 15 |
| 40 episode mappings and first watches for a known show | — | 36 |
| Same episode page again | — | 15 |
| Music, 20 initial playback baselines | 614 | 19 |
| Same music page again | 614 | 18 |
| One play count changed on that page | 627 | 61 |
| Reading, four verified files renewed | 40 | 5 |
| Seerr, 80 approvals | 126 | 47 |
| Steam, first 100 new games up to the job checkpoint | 1,328* | 35 |
| Steam, 111 unchanged ownership entries | 689 | 35 |

\* Earlier measurement taken partway through the port, before optimising that operation. A dash means no comparable measurement was recorded. These fixtures use synthetic provider responses. They do not measure an empty TMDB catalogue, live account throughput or outbound delivery.

## Episode and multi-feed follow-ups

[Serial replay results](episode-batches.json) include both scheduled jobs, per-request permission checks, transaction starts and foreground probes. All 38 original change cases improved, from 4,183 to 3,855 SQL calls in total. The highest individual result fell from 268 to 196. 25 changes used fewer than 100 calls. All 38 unchanged repeats used 26. All 76 validation digests matched the [previous replay](unified-batches.json).

| Recorded change | Add | Edit | Confirmed removal |
| --- | ---: | ---: | ---: |
| 40 episode ratings alone | 63 | 63 | 56 |
| 800 episode ratings alone | 71 | 71 | 56 |
| 40 episode watches alone | 158 | — | 168 |
| 800 episode watches alone | 161 | — | 168 |
| 40 watches and ratings | 184 | 63 | 196 |
| 800 watches and ratings | 196 | 71 | 196 |
| Episode collection | 182 | 176 | 164 |
| Movie across four feeds | 141 | 132 | 127 |
| Custom list, 44 items | 82 | 76 | 76 |
| First movie watch | 69 | — | 183 |

The mixed edit changes ratings only. Adding or removing changes both watches and ratings. The first four rows are ten additional isolated trials, each with its own unchanged repeat, excluded from the 38-case comparison. The 800-rating add and edit each made 24 recorded Trakt requests. The watch-only add made 92, including 85 history pages, and removal made 91, including 82 history pages. There is no in-place watch edit in this comparison. The episode collection add fetched 113 episode pages. Each request still checks current permission and worker ownership.

Scheduled changes share opening transactions, a bounded parent lookup and one closing activity observation for compatible value feeds. Each feed still needs a valid source receipt. Unmatched items, changes during reads and conflicting local edits retain ordinary reconciliation. Full history retains its own observation cutoff. Removals require a complete census and a durable cleanup cursor. Source receipts and stage cleanup use the same database snapshot.

A write window now allows 1,000 distinct titles and up to 1,800 observations. An episode history rebuild can process 1,000 titles together when at most 1,800 events remain. Denser histories fall back to 100-title reads without truncating the play sequence. The provider page limit and 40-parent catalogue bound are independent of those budgets.

The fixture contains 125,006 works and 20,006 linked plays. Runs used an isolated two-vCPU database with 1,536 MiB of RAM, one scenario at a time. The peak sampled memory in the original change cases was 380 MiB. The recording models terminal empty pages after short collection pages and repaginates the recorded collection at up to 250 rows. The final unmatched-feed guard was rechecked on the episode collection sequence. No live traffic, provider writes or export tests were used. Wall times exclude live latency and pacing. Worker yields can affect totals.

## Earlier scheduled changes after consolidating reads and writes

[Serial replay results](unified-batches.json) cover the tracking and list jobs together on 125,006 works and 20,006 linked plays. The 38 changes used **4,183 SQL calls**, down from **4,933** (15.2% fewer). All 38 improved and 25 came in under 100 calls. Each unchanged repeat cost **26** calls, previously 27. All 76 validation digests matched the earlier run. The totals include two intentionally withheld removals and one replay of an existing play ID. The table shows add / edit / confirmed removal.

| Change | Earlier SQL | Current SQL |
| --- | ---: | ---: |
| Movie rating | 68 / 68 / 61 | 60 / 60 / 54 |
| Movie collection | 71 / 67 / 64 | 63 / 59 / 57 |
| Watchlist | 62 / 54 / 55 | 54 / 47 / 48 |
| Dropped show | 65 / 57 / 58 | 57 / 50 / 51 |
| Resume position | 75 / 95 / 84 | 66 / 85 / 76 |
| Custom list, 44 entries | 106 / 98 / 98 | 89 / 83 / 83 |
| First movie watch | 77 / — / 209 | 70 / — / 185 |
| Show rewatch date | 106 / 104 / 104 | 79 / 78 / 76 |
| Episode collection | 220 / 213 / 196 | 183 / 177 / 165 |
| Same movie across four feeds | 226 / 215 / 201 | 189 / 180 / 168 |
| 40 episodes, one show | 227 / 72 / 237 | 197 / 64 / 205 |
| 800 episodes, four shows | 300 / 93 / 316 | 232 / 83 / 268 |

The remaining 13 cases over 100 calls break down into four episode collection observations, two watch removals, three four-feed changes and four grouped watch additions or removals. The four-feed add used 189 calls for 34 recorded requests. It has the most room to share database work across feeds. The 800-episode add used 232 calls for 113 requests. Both figures include dispatch checks. These are totals across both jobs for each change.

- A scheduled poll can open multiple feeds. Each still closes against fresh provider activity. History takes its own opening observation after establishing the local watch-link cutoff. A reset date has no category clock and requires a complete comparison.
- Stage finalisation clears consumed observations with the phase change. Source hashes and the local fingerprint publish together. Individual and bulk writes take policy and user locks in that order, then check current permissions. Per-request authorisation remains in place.
- The episode collection add fetched 113 episode pages. A missing linked movie play still required a full 82-page history check. Four feeds still need their own completion evidence. These counts include per-page checks and the grouped cases include watches and ratings together. The edit in both episode groups changes ratings alone.
- Offline fixture only, two vCPUs and 1,536 MiB, one run at a time. Peak sampled anonymous memory across change runs was 396 MiB. The original movie and episode collection recordings stopped on short pages. The fixture models empty terminal responses after them and repaginates the recorded rows at up to 250 per page. This tests importer behaviour given those responses, not live pagination or network latency. The withheld watch removal replayed one TMDB lookup. No live calls or outgoing jobs.

## Earlier shared change batches

[Serial replay results](shared-batches.json) count both scheduled Trakt jobs, including access checks, transaction starts and foreground probes. Each edit was replayed on a local fixture with 125,006 works and 20,006 linked watches, using two vCPUs and a 1,536 MiB memory limit. Every unchanged repeat took **27 SQL calls**, down from 40. Timings exclude live latency and pacing. SQL counts can vary with worker yields.

| Change | Add | Edit | Confirmed removal |
| --- | ---: | ---: | ---: |
| Movie rating | 68 | 68 | 61 |
| Movie collection | 71 | 67 | 64 |
| Watchlist | 62 | 54 | 55 |
| Dropped show | 65 | 57 | 58 |
| Resume position | 75 | 95 | 84 |
| Custom list, 44 entries | 106 | 98 | 98 |
| First movie watch | 77 | — | 209 |
| Show rewatch date | 106 | 104 | 104 |
| Episode collection | 220 | 213 | 196 |
| Same movie across four feeds | 226 | 215 | 201 |
| 40 episodes, one show | 227 | 72 | 237 |
| 800 episodes, four shows | 300 | 93 | 316 |

Edits to binary flags can change only the source record. The list edit reorders members. The first-play case has no in-place watch edit. Replaying the same ID and withholding an unverified removal both kept the watch intact. The two grouped cases add watches and ratings, change ratings, then remove both. The 800-episode removal previously took 508 calls. Repeated runs verify the saved state and link counts. One incomplete episode observation deliberately kept its collection flag until a clean scan confirmed absence.

### How to reuse this approach

1. Read activity and compare the saved source and local fingerprints in a single snapshot. Stop skipping at the first dirty dependency. A watch can clear a later resume position.
2. Stage bounded pages. Commit the records and cursor under the same worker lease, with the page size carried across retries. A verified complete feed is required before considering missing records.
3. Resolve catalogue identities by parent. Read local state, prior agreement and pending work for the affected keys in groups. Use `planSyncBatch` to split unchanged keys, safe remote writes and cases needing reconciliation. A conflict on one key can coexist with bulk updates to the rest.
4. Apply the provider's own rules. Trakt commits safe flag and rating changes together and defers removals while there are unresolved edits. Exact history removals use the same 750-title and 1,800-observation budgets as imports, keeping the watches for one title together. History replay still reads at most 100 titles at a time. Jellyfin uses the same comparison to skip unchanged titles or route favourite-only edits, retaining its own play count and duration checks.
5. Save the cursor and validate the job in one query when those operations are adjacent. Keep cursors that must commit alongside writes inside their original transactions. Trakt, Steam and Jellyfin share this checkpoint helper.

The collection comparison repaginates the same recorded items at up to 250 per response. The server can return fewer, so collection scans continue to an empty page. See [Trakt pagination](https://developer.trakt.tv/docs/pagination). The episode addition replayed 122 Trakt requests, each with a dispatch check. This limits the benefit of database batching alone. No live traffic or exports were used. These measurements apply to Trakt imports only.

## Earlier scheduled batches for whole shows

[Grouped import measurements](grouped-edits.json) cover the same offline workload as the earlier individual checks below. Both scheduled jobs ran with 2 vCPUs and 1,536 MiB, one scenario at a time. SQL totals include transaction starts, access checks and foreground probes. Counts vary slightly with probes and worker yields. Offline times exclude provider latency and pacing.

The test starts with four seasons of one collected show and no watches or ratings for its 40 episodes. It adds one play and a four-star rating per episode, lowers the ratings to three stars and then removes both. The history fixture contains every linked play from the recording and omits the unresolved records so removal is eligible. Checks cover exact link totals, plays, ratings, collection flags, season and series progress, conflicts and identical repeat digests.

| Episodes | Add plays and ratings | Edit ratings | Remove plays and ratings |
| --- | ---: | ---: | ---: |
| 40 before this pass | 1,958 | 1,046 | 2,649 |
| 1 | 265 | 90 | 281 |
| 10 | 287 | 90 | 271 |
| 40 | 287 | 90 | 280 |
| 800 across four shows | 346 | 112 | 508 |

**Crossing a batch boundary.** A 750-record tracking window originally prepared only its first 250 catalogue matches. The 800-episode test exposed 1,000 individual ID lookups on addition and 500 on edit. Preparing successive lookup pages removed those individual calls. Total SQL fell from 1,337 to 346 for additions and from 610 to 112 for edits. Removals cost 504 and 508 in the two runs. Collection stayed at 800, the original 20,006 links survived, and the selected seasons returned to their previous progress. Sampled container memory peaked at 427 MiB in the final 800-episode runs.

The 1- and 10-episode cases were collected during development. The 40-episode case was repeated after the last change. The JSON retains both 40-episode measurements from the fresh baseline. The performance comparison includes a fixed cost for verifying the whole linked feed. Dividing total SQL by changed titles overstates the cost of each additional title.

**Individual updates.** The fresh baseline used 21,805 SQL calls for cold import and tracking, 125,006 catalogue entries and 20,006 watches. Its validation digests matched the preceding offline cold run. The following matrix was recorded before the final multi-window change. The input definitions and coverage checks follow in the earlier baseline section. Each of the 51 immediate repeats took 40 calls and preserved the checked state.

| Operation | Add | Change | Confirmed removal |
| --- | ---: | ---: | ---: |
| Movie rating | 88 | 88 | 81 |
| Resume position | 95 | 115 | 101 |
| First movie watch | 98 | 308 | 254 |
| Additional movie watch | 127 | 308 | 254 |
| Show rewatch date | 122 | 120 | 119 |
| Dropped show | 84 | 76 | 77 |
| Watchlist | 80 | 72 | 73 |
| Movie collection | 104 | 100 | 97 |
| Episode collection | 503 | 494 | 414 |
| Custom list, initially empty | 122 | 112 | 112 |
| Custom list, 44 entries | 122 | 112 | 112 |
| Custom list, 525 entries | 131 | 130 | 130 |
| Custom list, 2,184 entries | 175 | 171 | 171 |
| Same movie across four feeds | 287 | 260 | 243 |

The movie watch change replaces the provider ID. A missing link still requires full verification. The large list uses the complete 2,182-member subset for confirmed reorder and removal. The episode collection removal took 7.71 seconds offline, including 279 page reads with a permission check before each one. An incomplete episode response deferred removal and preserved the added episode. No live request or export job ran in these replays.

**How updates share the cold import path**

1. Check the provider activity clocks and local tracking hashes. For affected feeds, stage bounded groups of pages and match unchanged source fingerprints independently of their page positions.
2. Group pending observations by parent and resolve catalogue identities together. Reuse the initial import writer for eligible fresh changes. Reconcile resume positions after history. Preserve list order separately.
3. Compare additions, edits and missing values for a complete ratings, collection, watchlist or dropped-status feed in one bounded operation. Keep ambiguous matches, conflicts, pending local work, generated collections and changes requiring delivery on their ordinary paths.
4. Require a stable complete history before deleting any play. Recheck exact links under the account lock, replay affected titles in groups of up to 100 and rebuild parent totals together. A movie-only scan with a missing link triggers full verification before applying a replacement.

## Earlier individual baseline by operation

[Individual edits and repeat results](individual-edits.json) include the earlier comparison and the expanded matrix under `followUp`. Each scenario started from the same restored account with the titles already in Coast. Both scheduled import jobs ran after each synthetic edit and again without edits. The 51 trials ran serially on two vCPUs and 1,536 MiB with the network disabled and no outbound jobs. Each SQL count includes transaction starts and foreground probes. Small differences between runs can come from probes and worker yields.

| Operation | Add | Change | Confirmed removal | Change tested |
| --- | ---: | ---: | ---: | --- |
| Movie rating | 89 | 89 | 82 | 4.5 to 2.5 stars |
| Movie resume position | 178 | 176 | 181 | 27% to 57%, then cleared |
| First movie watch | 121 | 466 | 297 | New play ID and corrected date |
| Additional movie watch | 119 | 466 | 297 | Replaced the second play, preserving the first |
| Show rewatch date | 123 | 121 | 120 | Moved reset time, then confirmed reset cleared by exact show ID |
| Dropped show | 157 | 126 | 154 | Timestamp only, still dropped |
| Watchlist | 117 | 77 | 110 | Rank only, still listed |
| Movie collection | 143 | 125 | 135 | Timestamp only, still collected |
| Episode collection | 607 | 610 | 565 | Timestamp only, still collected |
| Custom list, initially empty | 124 | 114 | 113 | Renamed the one-item list |
| Custom list, 44 entries | 124 | 114 | 114 | Swapped first two entries |
| Custom list, 525 entries | 134 | 133 | 133 | Swapped first two entries |
| Custom list, 2,184 entries | 186 | 182 | 182 | Reordered the complete 2,182-member subset |
| Same movie across four feeds | 355 | 292 | 327 | Changed rating, collection timestamp, watchlist rank and 44-entry list order |

**What changed in Coast.** Watchlist, collection and dropped status are membership flags. The middle column measures processing a changed provider record while the local flag stayed true. For both movie plays, changing only the timestamp on the same ID cost 95 calls and kept the original date. Replacing the ID and timestamp changed the stored play without increasing the play count. A show rewatch reset is a separate operation. Coast has no dedicated Trakt favourites import in these jobs.

**Coverage and removal safety.** The original recording had unresolved records. For the complete cases we simulated new provider responses containing all linked entries and excluding only the unresolved records. No matching rules or removal checks changed. A fresh activity stamp triggered each removal check. The observed outcomes were as follows.

| Incomplete feed | Unresolved | SQL before deferral | Result after complete observation |
| --- | ---: | ---: | --- |
| First watch / additional watch | 11 | 320 / 319 | Only the synthetic play was removed. All 20,006 original links survived. |
| Custom list | 2 | 179 each for reorder and removal | Order could change and removal restored all 2,182 original members in order. |
| Episode collection | 32 | 598 | Only the added episode was cleared. All 27,747 original memberships remained. |

The episode-only read skipped movie collection and traversed 278 pages plus the terminal empty page. The complete removal took 36.08 seconds offline. Two missing-value queries against `sync_values` took 9.30 and 13.69 seconds. This remains a separate query-cost concern. The early truncated episode fixture and an incomplete show confirmation fixture were excluded and rerun with complete responses.

**Repeat checks.** All 51 immediate repeats cost 40 SQL calls, four replayed Trakt reads and zero TMDB reads. The validation digests and target states stayed identical across each repeat. The fresh import used 21,882 SQL calls and matched the preceding run’s validation digests after refresh and repair. Peak sampled memory was 462.1 MiB for an edit and 797.9 MiB for the cold import. The earlier four-feed comparison measured 2,127 calls before batching and 350 after.

Four unchanged lists had fewer matched items than their Trakt headers reported. Reopening those lists on an unrelated edit previously cost 41 unnecessary member pages. A matching timestamp, count and header can now reuse an agreed list while keeping the original retry deadline. Changed lists still read every member page. Coast uses both Trakt and TMDB identities to confirm previously linked movies and shows in a single query, keeping the new order. New members, ambiguous identities and catalogue issues use the ordinary matcher. The 44-entry addition dropped from 1,896 calls to 124. The 525-entry addition dropped from 2,079 to 134.

## SQL calls for incremental Trakt changes

[Recorded results and workload definitions](bundled-import-scaling.json) cover a single account with 125,006 works, 20,006 watches and 7,185 list entries. Every run used isolated PostgreSQL 17 and Bun with no network or outbound jobs. Movie pages were derived from the recorded mixed feeds. The runner simulated the edits and corresponding activity timestamps. Each run included the worker, queue, transaction starts and foreground SQL probes. Counts measure application database calls, including reads. A single call can affect many rows.

| Scheduled job | No item hashes | With hashes | Combined checks | Batched ratings | Final Trakt reads | Final TMDB reads |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Unchanged after edits | 44 | 44 | 40 | 40 | 4 | 0 |
| One movie rewatch and one changed movie rating | 231 | 235 | 198 | 165 | 20 | 0 |
| One removed movie rating | 140 | 133 | 117 | 86 | 13 | 0 |
| Unchanged after removal | 44 | 44 | 40 | 40 | 4 | 0 |
| One missing watch, full recheck required | 571 | 424 | 325 | 319 | 98 | 4 |

The first two columns use the same restored database. Both orders of the two-edit comparison gave the same counts. Removal trials ran once per variant. The final two columns of SQL measurements come from independent full imports. Each used two vCPUs and 1,536 MiB, with one run at a time. These are offline results. Live pacing, retries and queue yields can change the totals.

- Per-item hashes alone saved calls on removals but added four on two edits. Coast reuses exact matches from the same account generation when the local branch still agrees. It keeps the original full-check deadline and invalidates the read marker when starting a replacement.
- The combined check verifies the job policy, account and lease in the same query before each Trakt request. The last run also combines stage receipts and processes clean movie rating additions, edits and removals in one transaction. It still runs identity matching and checks for conflicts, pending deliveries, enabled webhooks and other destinations. A local edit or incomplete match falls back to ordinary reconciliation.
- A movie-only read cannot remove a watch. The missing watch forced a full history recheck and stayed linked because 11 observations were unresolved. Independent database tests exercise actual removal with complete evidence. The source comparison covers IDs, watch dates and references, ordered list membership, remote values and conflict flags. The results matched the corrected reference for every phase.
- The final cold import used 21,820 calls. Refreshing 100 movies and 100 shows used 3,577 calls. Repairing ten movie and ten episode overviews across that same set used 3,807. The highest sampled working set was 772.1 MiB. Samples taken every 500 ms include app and database memory, shared memory and kernel memory, excluding file cache. Short peaks may be missed.
- The earlier CPU and memory trials in the data file predate a fix for a duplicate rating when an anthology alias appeared after the first catalogue batch. They show resource usage only. Current imports wait for the catalogue to resolve those aliases before writing the rating.

## Earlier full catalogue and local scaling trials, December 12

The private fixture pairs frozen Trakt reads with a fresh TMDB capture covering every season advertised by the returned shows. The baseline took 403,175 observed SQL calls across a memory stop and checkpoint resume. Sharing verified alias resolutions and splitting large series into bounded writes brought the offline replay to 40,435 calls. Packing smaller shows together and removing redundant configuration lookups brought it to **35,160**. The latter replay took 146.84 s with provider delays removed and the previous four-read scheduler. Its sampled combined peak was 930 MiB. These are import measurements on two database CPUs, with no exports.

The replay matched the baseline for catalogue identities, dated watch links, list positions and tracked values. It produced 125,006 works including 108,218 episodes, 20,006 watches and 7,185 list items. Unresolved observations still went to review. Of the remaining calls, 9,155 checked job permissions and 4,357 looked up external IDs. The permission checks remain in place. The full replay is still above 20,000 calls.

A smaller offline replay preserved recorded TMDB delays for 362 reads. The four-read, 25 ms version took 44.04 s and 8,508 SQL calls. The eight-read rolling version with packed writes took **37.96 s and 8,242 calls**, peaking at 40 starts per rolling second. Both produced the same 22,494 works and 2,682 watches. These timings include several changes and cannot isolate the effect of pacing alone.

The optimised replays disabled automatic statement preparation in the benchmark process. In a paired sample with 8,508 calls in each run, that reduced peak sampled database memory from 688 to 481 MiB. Coast now disables automatic statement preparation for the shared Bun pool. Parameters remain bound. The bundled memory check below explains the tradeoff. Database memory here includes anonymous, shared and kernel memory and excludes file cache.

### Local catalogue scaling

[All 27 trials](catalogue-local-scaling.json) ran one at a time with PostgreSQL 17.12 limited to 1,536 MiB. Each fresh database received 640 movies and 640 shows in independent batches of 40 parents, including 1,321 seasons and 16,275 episodes. Each trial produced the same external ID digest. Timing includes decoding recorded responses and importing the catalogue. It excludes network delays, private tracking, fixture setup and result verification. Workers here process concurrent batches in one Bun process. They are independent of TMDB request slots.

| PostgreSQL vCPUs | 2 workers | 4 workers | 8 workers |
| ---: | ---: | ---: | ---: |
| 2 | 5.52 s | 5.39 s | 5.99 s |
| 4 | 5.17 s | 5.00 s | 4.61 s |
| 8 | 5.14 s | 4.24 s | 3.84 s |

Each cell is the median of three trials with varied run order. With two vCPUs, eight workers increased contention for writes. At eight vCPUs, going from four to eight workers cut median time by 9.5% but raised median database CPU time from 10.40 to 15.72 CPU-seconds. The largest sampled combined working set was 820 MiB. Memory was sampled about once per second and can miss transient peaks. The host also ran other services. Individual runs varied considerably, particularly the four-vCPU, two-worker case (4.92–8.14 s).

The importer uses the smaller of CPU affinity and the container quota, rounded down to at least one CPU. It assigns one local worker at one CPU, two at two through five, three at six or seven and four at eight or more. It divides the existing provider request budget across those workers. Actual database capacity can differ when PostgreSQL runs on another host. The tests below measure import throughput without simultaneous video playback.

## Complete show imports and refreshes

The movie or show is the catalogue target. An episode, season, list or collection reference can introduce a show. Every reference to the same TMDB show supplies the same catalogue request. Coast uses the returned inventory, including season zero and seasons with no watches. It requests the first few seasons and credits alongside show details, bundles remaining seasons in groups of up to ten, and fetches individual seasons when the appended data is missing or invalid. No request per watch is needed. An unresolved Trakt-only parent can represent only the references supplied until a verified catalogue match is available.

A catalogue refresh reads the inventory again. A local digest cannot reveal a change at TMDB. After fetching, Coast compares season hashes and verifies the stored slots, aliases and exclusions. Only changed branches need episode reconciliation. Personal observations have separate hashes. Importing an episode does not imply anyone played it.

[Serial synthetic comparison](parent-catalogue-staggered40.json) with 80 ms simulated latency per provider read, one run per variant. Both variants imported every advertised season. The comparison uses individual reads for the remaining seasons in the first variant and additional bundles in the second.

| Catalogue | Trakt watches | TMDB reads before → after | Cold time before → after | SQL cold / repeat |
| --- | ---: | ---: | ---: | ---: |
| 2 seasons, 24 episodes | 24 | 1 → 1 | 256 → 288 ms | 95 / 49 |
| 30 seasons, 360 episodes | 24 | 26 → 4 | 2,561 → 678 ms | 95 / 49 |
| 34 seasons, 408 episodes | 400 | 30 → 4 | 3,437 → 1,556 ms | 208 / 83 |

All nine cold cases and nine follow-ups matched across watch facts, identity, links, sync values, tracking state and record counts. The three series above needed no further TMDB reads on a repeat. Missing references still require verification. The incomplete episode case originally used three reads on the repeat. The current worker test below covers the subsequent repair. The missing show retried once. No provider requests went to live services.

**Scope of historical results** The full account recordings below predate full season coverage. They measure the earlier selected-season strategy. The complete-show results above use generated data because the recording does not include every untracked season.

## Full Trakt cold import with staggered TMDB reads

The [new run](real-trakt-cold-staggered40.json) finished in **21m 59s**, versus [92m 55s](real-trakt-cold-baseline.json). That is **4.23×** the throughput and **76.3% less elapsed time**. Both used fresh local databases and read-only provider requests. The baseline hit a 429 cooldown and repeated a history fetch after the account changed. The new run had no rate limits or retries. This comparison includes those differences.

| Measurement | Baseline | Staggered reads and batched writes |
| --- | ---: | ---: |
| First watch observed | 10m 10s | 2m 40s |
| History and resume positions complete | 33m 40s | 8m 50s |
| All tracking categories | 62m 50s | 17m 11s |
| List job alone | 30m 04s | 4m 47s |
| Client SQL calls | 4,371,020 | 1,377,852 |
| TMDB requests | 11,194 | 9,956 |
| Trakt requests | 926 | 722 |
| App CPU time | 572 s | 170 s |
| App peak resident memory | 131 MiB | 149 MiB |
| Foreground database probe p95 | 0.82 ms | 1.16 ms |

Milestones use ten-second samples of committed state. From first observed watch to history and resume completion, the interval fell from about 23m 30s to 6m 10s even excluding the initial fetch and baseline cooldown. The collection download itself still took roughly four minutes. The database probe was a trivial SQL query, and neither run measured UI latency.

Read-only comparison confirmed the same 20,017 history observations, 19,929 dated watch links, 88 unmatched plays, 50,616 sync values including five resume positions, 50,093 catalogue works and 125 distinct matching issues. All 7,182 imported positions across 23 lists followed their own captured source order. Trakt returned two adjacent pairs in a different order in one list. Neither run created outbound jobs.

The original receipt counts 50,617 rows after joining to Trakt aliases. One rated show has two aliases. The category totals and a comparison grouped by Coast identity both confirm 50,616 distinct sync values.

The timed build predates the series play-count correction described below. The corrected code was tested on generated imports. The elapsed times above are for the original timed snapshot only.

## Serial SQL profiling on 12 December

[Replay measurements and comparison checks](sql-profile-staggered40.json) cover the previous importer with corrected series counts, a grouped version and a final version with fewer round trips. Each ran alone on a fresh local database using the same recorded Trakt pages. The driver disabled external traffic, replaced provider responses with captured data and resumed each job immediately. Three TMDB bundles per run were assembled from verified responses with matching show, season and language. Each run consumed 722 Trakt responses. The prior and final versions consumed 9,957 TMDB responses, the intermediate version 9,956. There were no missing responses, retries or outbound jobs.

| Measurement | Prior replay | Grouped | Final |
| --- | ---: | ---: | ---: |
| SQL client calls | 1,380,704 | 601,513 | 512,344 |
| History | 773,468 | 229,131 | 195,432 |
| Collection | 419,422 | 197,775 | 160,933 |
| Lists | 152,513 | 139,344 | 121,361 |
| Other categories and job overhead | 35,301 | 35,263 | 34,618 |
| Transaction starts, included above | 90,678 | 44,207 | 44,208 |
| Offline elapsed time | 235.3 s | 150.0 s | 151.9 s |
| Importer CPU time | 74.7 s | 48.6 s | 51.6 s |
| Highest sampled importer RSS | 312 MiB | 343 MiB | 346 MiB |

The profiler counted SQL client calls, including transaction starts, under their active async function paths. It excludes statements executed inside PostgreSQL triggers. In the prior replay, metadata ingestion accounted for 644,022 calls, recalculating episode membership and progress for 252,696, and individual sync reconciliation for 147,700. The final counts were 217,695, 40,666 and 31,532 respectively. These are alternate groupings of the stage totals above.

- The importer can batch the first episode with its siblings, reuse an already published season response within the same resolver and record a verified miss without sending its entire batch through individual reconciliation.
- New episodes trigger grouped show and season calculations. Existing status flags and complete series play counts survive changes to the set of known episodes. Shell writes for each show run serially because they share its lock.
- The last pass combined ordered identity and show locks, checked ownership after locking, read existing Trakt bindings with their media and skipped redundant lookups for newly inserted identities. This saved 89,169 more calls. The two revised versions finished within two seconds of each other. One run per version supports no further latency claim.

Comparing by stable identities found zero changes to 19,929 dated watch links, 37,420 tracking records, 50,616 sync values, 103,782 catalogue aliases, 125 matching issues or 7,182 ordered list entries. All 83,614 snapshot payloads matched after excluding artwork and detail refresh timestamps. Eight synthetic imports and their follow-ups also retained their facts, aliases, links, sync values, states and counts. The 400-episode case fell from 3,389 to 1,286 cold calls and held at 149 on a repeat.

PostgreSQL ran in a separate 1 GiB container. The host memory check sampled every five seconds, with a low of 49% reported free and no observed swap growth. The final replay used 62.9% fewer calls and 35.4% less offline elapsed time than the prior replay, with 34 MiB higher sampled importer RSS. The 21m 59s provider run remains the latest measurement with network latency. Earlier overlapping trials were stopped and excluded.

## Trakt title batches and repeat syncs on 12 December

[Paired replay results](trakt-pipeline-staggered40.json) compare the preceding local importer with the revised importer. Each run used a disposable PostgreSQL 17 database. The cold starts used empty catalogues. The first repeat cloned each completed cold database. Both the steady repeat and the changed repeat cloned the completed first repeat independently. The changed input added one dated watch of a known movie and edited one movie rating. No exports or network traffic ran.

| Input | SQL calls before → after | Offline seconds before → after | Importer CPU seconds | Peak sampled importer MiB |
| --- | ---: | ---: | ---: | ---: |
| Cold | 512,348 → 339,154 | 192.8 → 137.0 | 73.7 → 46.2 | 307 → 356 |
| First repeat | 51,604 → 20,757 | 51.7 → 29.0 | 9.2 → 6.2 | 244 → 252 |
| Steady repeat | 51,590 → 20,744 | 43.6 → 25.6 | 8.4 → 6.2 | 243 → 253 |
| One watch and one rating change | 51,649 → 20,819 | 55.1 → 29.3 | 9.2 → 6.3 | 227 → 226 |

The cold run used 33.8% fewer SQL calls. Steady repeats used 59.8% fewer. These are individual offline runs with timing noise. An intermediate build before the final ratings pass ran cold in 114.7 seconds with 362,800 calls. The final build reduced calls further. The first watch and completed history were observed at the same 10-second and 70-second sampling points in both paired cold runs. Host memory was sampled every five seconds, with at least 42% reported free during the paired imports and no observed swap growth. Only one replay ran at a time, with a 700 MiB importer guard and a separate 1 GiB PostgreSQL limit.

Before the provider-read pass, Trakt reads were 722 cold and 721 per repeat in both versions. Cold TMDB reads fell from 9,957 to 9,907. All repeats still needed 171 TMDB reads. The history snapshot includes 88 unmatched plays, so it cannot establish a clean skip checkpoint or certify removals. The local speedup excludes provider pacing and latency. Retryable misses and repeated inventory reads are the next targets.

All paired runs agreed on dated links, tracking, ratings, sync values, catalogue aliases, matching issues and ordered list entries. Both versions added one anthology season rating on the first repeat. The steady repeat changed none of the compared data. The changed repeat added exactly one watch link and changed one rating. The 40-title collection test also verified that removing or restoring one title reconciles just that title.

Of 83,614 public metadata snapshots, 27 differed after ignoring refresh timestamps. Different request grouping chose different captured versions of cast and facts. Reprocessing the saved payloads through the TMDB adapter reproduced both values for all 29 differing fields. The replay combined verified series and season responses for the same IDs and locale when a request bundle differed. A repeat requested a bare show whose captured season-bundled lookup returned a TMDB 404. The same recorded missing-show response was reused for both repeat paths. The original incomplete trial is excluded.

Eight generated cases retained the same facts, aliases, links, sync values, state and counts in both phases. The 400-episode case went from 1,286 to 798 cold calls and from 149 to 93 on repeat. The missing-parent fixture cost one extra query in each phase.

## Avoiding unchanged provider reads

On scheduled jobs the worker compares consecutive eligible feeds together. It stops at the first changed feed, applies it, then checks later feeds against the resulting local state. An existing partial stage cannot be skipped. A reused feed needs neither an empty stage nor a queue checkpoint.

For changed history, scheduled imports can append up to eight full pages (2,000 plays) per transaction, checking the two-second budget between reads. Short pages get their own durable boundary. The append uses one statement shape for every page size and preserves ordinals. History and rating receipts can be verified in groups of 2,000. A large backlog falls back to the smaller reconciliation window. Individual changes still follow the normal conflict, account and permissions checks.

Scheduled episode matching can reuse a recorded missing or unverified episode for up to an hour if its title, episode slot and provider IDs match and no local binding was found. It stays unmatched, which continues to block absence cleanup. A manual import bypasses this shortcut. No provider error is converted into evidence for a removal.


Scheduled imports compare a complete set of Trakt category timestamps with a PostgreSQL fingerprint of the relevant local state. The hash includes the connection, sync policy, local values and reconciliation receipts. Movie and episode watches participate in the history hash. Derived series and collection totals do not. Rebuilding those totals during the cold import had caused an unnecessary history scan on the next run.

- A read hint expires after 24 hours, or four hours for unmatched observations. Skipping a read never extends its deadline. Manual and bootstrap imports bypass hints. Starting a replacement invalidates the previous hint. A change to local state, provider activity or account generation forces fresh work.
- Missing or malformed stamps force a read. Rewatch resets lack a dedicated stamp, so that feed still gets a full read. A changed history still goes through its terminal empty page and a fresh closing check before removals. An unresolved positive blocks history cleanup. Read hints do not mark initial sync complete.
- TMDB remains authoritative when it has a match. A show without a TMDB ID can use its stable Trakt identity when lookup finds no match. Only this fallback hierarchy accepts Trakt-only seasons and episodes. There is no match by title, fabricated stream or background requirement to acquire a TMDB ID. Rate limits, conflicting identities and outages retain their normal error or review paths.
- Trakt-only episodes keep separate watch references and timestamps. When the provider later supplies a verified TMDB show ID, Coast can attach the identity to the same parent. An occupied slot with a different episode identity requires review.
- A bounded cache shares public TMDB external-ID responses by provider scope, source, ID and media kind. No member activity is cached there. The recorded history contained 73 episodes of one series without a TMDB parent. The old importer made 146 TMDB searches for its two external IDs.

[Recorded import measurements](trakt-provider-reads-staggered40.json) compare isolated serial GET replays on PostgreSQL 17. The comparison uses the same cold input as the preceding pipeline pass. The changed replay advances the Trakt watched and rated clocks alongside its two synthetic edits. The preceding comparison changed only the payloads because that importer fetched them unconditionally.

| Input | Trakt GETs | TMDB GETs | SQL client calls | Offline seconds |
| --- | ---: | ---: | ---: | ---: |
| Cold | 722 → 723 | 9,907 → 9,759 | 339,154 → 339,444 | 137.04 → 156.94 |
| First repeat | 721 → 23 | 171 → 0 | 20,757 → 637 | 28.97 → 3.00 |
| Steady repeat | 721 → 9 | 171 → 0 | 20,744 → 289 | 25.57 → 0.55 |
| One movie watch and one rating change | 721 → 229 | 171 → 8 | 20,819 → 7,646 | 29.29 → 12.87 |

The first repeat added one rating after a later list import established an anthology mapping. Steady repeats made seven activity reads and two rewatch page reads. All checked data stayed identical. Changing history still required 202 pages to prove coverage. Changed input added one watch and changed one rating.

The cold comparison preserved every earlier watch link and added 73 distinct plays under one Trakt parent and 19 seasons. Source IDs and dates matched for all 20,002 linked watches out of 20,017. The remaining 15 observations lacked verified matches. Three additional list memberships shifted positions while preserving all prior relative order. Skipping a metadata refresh left one unused TMDB season shell out of the fresh catalogue. One public snapshot differed. No private tracking value was lost.

One earlier run stopped when host swap increased by 807 MiB. During the successful cold replay, the highest five-second importer RSS sample was 397 MiB with no swap growth. The host had varying load and the cold run took longer. Times exclude provider latency and pacing. These measurements demonstrate follow-up savings only. No live reads, provider writes or exports ran in this comparison.

## Full Trakt benchmark after housekeeping

[Measurements, request breakdowns and verification](trakt-full-benchmark-staggered40.json) cover two serial passes of the same frozen account on disposable PostgreSQL 17 databases. Each pass started empty and cloned the previous step for each subsequent scheduled sync. All runs used the category hashes. The paced pass kept Coast’s 250 ms Trakt interval and staggered TMDB dispatch at up to 40 starts per second. The local pass disabled those waits. Both replayed saved GET responses without internet latency or queue delays between chunks. No exports or live calls ran.

| Scenario | Paced | Without pacing | SQL calls | Trakt | TMDB | App CPU | Peak sampled app RSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Cold | 549.32 s | 186.23 s | 339,416 | 723 | 9,756 | 72.97 s | 311 MiB |
| First repeat | 7.27 s | 2.33 s | 624 | 23 | 0 | 0.56 s | 148 MiB |
| Unchanged | 2.36 s | 0.70 s | 274 | 9 | 0 | 0.30 s | 73 MiB |
| Add a movie watch and change a rating | 69.61 s | 19.31 s | 7,641 | 229 | 8 | 3.64 s | 177 MiB |
| Unchanged after edits | 2.44 s | 0.57 s | 274 | 9 | 0 | 0.30 s | 81 MiB |

Counts, CPU and memory in the table refer to paced runs. SQL counts include transaction starts and exclude server-side trigger work. Importer RSS peaked at 380 MiB without pacing. The memory guard observed no swap growth during either replay series. The paced cold database probe had 0.92 ms p95 across lightweight queries. One run per configuration gives directional timings. Use the unpaced column for comparisons with earlier local measurements.

- Tracking took 370.54 seconds. The first sampled watch appeared at 60 seconds and history and resume positions were complete by the 150-second sample. Lists took another 178.53 seconds. History, collection and lists accounted for 124,674, 104,248 and 100,446 SQL calls respectively.
- Both cold snapshots matched across all checked fields. Of 20,017 source events, 20,002 linked to the correct identity and timestamp. All 15 unresolved events were episodes without a verified match. The importer retained 73 distinct events under a Trakt-only parent. The 49 catalogue issues span all categories. They are not a count of missing watches.
- The first repeat picked up one rating after an anthology mapping became available. Both unchanged repeats produced no differences. The injected movie watch matched its exact reference and timestamp once and the new rating matched its input on both subsequent checks. The changed run still needed 202 history pages, 10 rating pages, 15 activity checks and two rewatch pages. No retries, replay misses or outbound jobs occurred.
- The pre-hash unchanged replay made 20,744 SQL calls and 892 provider requests. The preceding hashed version made 289 calls and nine requests. Combining the lease check and creation of a skipped stage reduced that to 274 calls with the same nine requests. A malformed saved hint now requires a fresh read.

### Tracking and list overlap

The harness runs tracking before lists. Production prioritises history and progress and can resume list work independently. The jobs have separate permissions, schedules, ordering rules and retries. In this earlier benchmark both used the shared catalogue and bounded matching batches of up to 100 rows and 40 movie or show roots. They do not yet share one raw input plan.

Among 7,185 memberships across 23 lists, 1,425 of 6,340 distinct movie or show roots already had tracking values. The other 4,915 were unique to lists. A separate instrumented cold replay observed 4,835 TMDB reads during tracking and 4,924 during lists. No identical TMDB URL was fetched by both jobs. One resource path overlapped with different query parameters. All 180 repeated exact requests occurred within tracking. This makes the within-tracking repeats a better target for investigation than merging the queues solely to reduce TMDB calls.

### Earlier hash experiments

These prototypes preceded the persistent implementation below. They measured local calculations in isolation.

- For user tracking, scope the root by account and category. Compare title, season, episode and finally individual play IDs and values. Keep repeated watches distinct. Preserve list order and include list identity, headers and membership. Avoid invalidation by artwork or another account’s activity.
- For catalogue data, use a separate shared provider and item scope. A metadata change should invalidate matching only when the relevant identity or structure changes. A hash of saved metadata cannot reveal remote changes before a provider signal or fetch.
- Seven samples on 20,017 source watches gave 5.41 ms to group and hash titles in memory. A separate SHA-256 per event plus 256 ID groups and both category summaries took 15.65 ms. With hashes already built, the group index narrowed the movie edit from 1,247 title comparisons to five and saved about 0.09 ms. Alphabetical grouping would introduce unnecessary invalidations on title changes.
- On temporary database rows for 20,002 linked watches, rebuilding a hierarchy directly from the source tables took a median 57.73 ms. Updating a single watch timestamp and its ancestors took 4.65 ms. Exactly one episode, one of 38 seasons and one show changed for the 811-watch series. The cached root matched a full rebuild.
- Rebuilding eight category roots from 50,690 stored sync values and 7,185 list members took 168.31 ms. Reading the saved roots took 0.30 ms. Each simulated edit and removal changed only the expected category. Reordering a list affected lists alone. Physical row order had no effect. These tests exclude persistent write costs, concurrent writers, empty lists and detection of local edits absent from the sync receipts.
## Persistent catalogue and tracking hashes

- TMDB snapshots carry a content hash for the provider data excluding children and refresh timestamps. A season combines its content hash with stored episode hashes in episode order. A show combines its own content hash with season hashes in season order. Language and region remain separate. Existing snapshots fill in on refresh. A branch describes the locally stored part of the catalogue. Detecting a remote change still needs a provider signal or a fetch.
- An episode refresh checks current slots, exclusions and aliases alongside the hashes. Unchanged episodes keep their timestamps. Missing, moved and changed children use normal ingestion. The catalogue remains independent of private activity.
- Private hashes belong to one user and category. Each changed title or episode marks one leaf dirty. On demand, PostgreSQL recomputes affected leaves, season and title branches and the category root. Plays retain their individual IDs and dates. Lists use a leaf per list with its header and ordered membership. Moving a child or deleting an entry invalidates the old parent as well.
- Connection generation, settings, sync receipts, conflicts, watch links and tombstones remain separate checks. A matching local root alone never proves that a remote watch disappeared. Manual and initial syncs still read the source. Scheduled reuse requires a matching activity stamp and a fresh checkpoint. Unmatched items shorten reuse to four hours from 24 hours. Rewatch resets have no reliable independent activity stamp, so still require a read.
- The migration adds write and storage costs. It invalidates affected tracking leaves even for profiles that have not yet synced. SQL client counters exclude the work done by triggers. The media-first tracking index supports parent membership checks. A local two-parent probe over 25 repetitions measured 1.291 ms median before the index and 0.006 ms afterwards. This is a query measurement, separate from the full run.

### Recorded results after grouping

[Nested hashes and grouped writes](trakt-nested-staggered40.json) compare one serial replay per case against the previous staggered importer. Both runs used recorded GET responses, application dispatch pacing and two PostgreSQL CPUs. The database VM limit increased from 1 GiB to 1.5 GiB after an intermediate run stalled. Times exclude network latency and queue waits. The SQL count measures client calls including transaction starts. It excludes work inside triggers.

| Import | SQL calls before → after | Seconds before → after | Trakt reads before → after | TMDB reads before → after |
| --- | ---: | ---: | ---: | ---: |
| Cold | 339,416 → 49,311 | 549.32 → 501.86 | 723 → 603 | 9,756 → 9,119 |
| First repeat | 624 → 533 | 7.27 → 16.48 | 23 → 23 | 0 → 0 |
| Steady repeat | 274 → 182 | 2.36 → 2.40 | 9 → 9 | 0 → 0 |
| One added watch and one rating edit | 7,641 → 2,411 | 69.61 → 34.45 | 229 → 109 | 8 → 8 |
| Repeat after the edit | 274 → 182 | 2.44 → 2.52 | 9 → 9 | 0 → 0 |

History fell from 124,674 to 8,871 SQL calls. The first watches appeared at the 30-second sample, down from 60 seconds. The importer finished history by the 110-second sample and progress by 120 seconds. Collection and lists still accounted for 15,158 and 15,568 calls. The cold replay peaked at 345 MiB of sampled importer memory with no observed host swap growth.

All 20,002 linked plays matched their recorded IDs and timestamps. Fifteen unresolved plays remained unlinked. The first repeat was slower despite fewer calls and picked up one additional rating after an anthology mapping became available. The steady repeats changed no compared data. The injected edit produced exactly one new play and the expected rating. Hash storage included 63,302 tracking nodes in 21.7 MiB including indexes, plus 3.2 MiB of catalogue hash column data across 50,092 TMDB snapshots.

### Combining personal tracking after catalogue resolution

The [fixed catalogue comparison](trakt-nested-staggered40.json) isolates the second stage. Each run cloned the same 50,187 media items and 83,708 metadata snapshots from the recorded import, cleared the clone's personal state and used the same frozen Trakt aliases. A verified anthology season takes priority over its parent. Neither arm made TMDB requests. Both consumed the same 602 recorded Trakt reads initially. Times include staging, application and cleanup with provider delays disabled. Each case ran once. These are prototype measurements, separate from the paced cold import above.

| Tracking case | Separate SQL | Combined SQL | Separate seconds | Combined seconds |
| --- | ---: | ---: | ---: | ---: |
| Empty personal history | 25,442 | 12,018 | 55.75 | 46.41 |
| Unchanged | 182 | 184 | 0.49 | 0.54 |
| One added watch and one rating edit | 2,262 | 2,164 | 9.84 | 7.34 |

The prototype planned 57,927 observations in 167 batches. Each batch kept a movie or episode's records together within 250 distinct items, 250 observations per source and 650 observations total. These limits cover the fixture. An oversized item still needs a resumable split before rollout. The 40-title cap for catalogue work served no purpose once matches were known. Durably dated watches kept individual references. Eligible positive events, state and sync decisions were written together per table. Resume positions, rewatch boundaries and exceptions retained ordinary reconciliation. List members retained their ordinals, with header reconciliation, order and removal checks kept separate.

- The initial run cut client calls by 52.8%. Inserts into tracking events fell from 520 to 172 and sync value inserts from 589 to 180. Peak sampled importer memory rose from 249 to 273 MiB with no observed swap growth.
- The 40-title prototype took 14,067 calls. Simply removing that cap split one item's records across batches, forcing 245 individual watch lookups and raising the total to 22,115. Keeping each item together avoided that fallback. Checking up to 500 existing receipts before forming batches reduced the edited case from 3,562 to 2,164 calls.
- Compared watch IDs and dates, tracking state, ratings, sync values, public catalogue entries and snapshots, issue records and all 7,185 ordered memberships across 23 lists matched. The changed input added one dated play and changed one rating exactly once. A further unchanged run left those results intact.

Packing up to eight pages, 1,000 items or two seconds of input per transaction reduced the first import to 8,180 SQL calls in 42.80 seconds. Increasing the mixed write size to 750 resolved items and 1,800 references, with up to 1,000 receipt checks, gave the following results.

| Fixed catalogue | Separate SQL → packed SQL | Separate → packed time |
| --- | ---: | ---: |
| First personal import | 25,442 → 5,900 | 55.75 → 39.23 s |
| Unchanged | 182 → 174 | 0.49 → 0.55 s |
| One added watch and one rating edit | 2,262 → 1,192 | 9.84 → 6.28 s |

The packed trial cut initial SQL calls by 76.8% and elapsed time by 29.6%. Sampled peak memory rose from 249 to 320 MiB. The empty terminal history page remained mandatory. All compared data matched, including ordered list memberships. The edited rating and additional dated watch each appeared exactly once after a second run.

An earlier trial also changed catalogue matching. It initially increased SQL calls to 69,230. Resolving episodes before their parent observations reduced this to 42,145, with 677 fewer separate TMDB season reads. But staging every feed delayed the first watch sample from 30 to 150 seconds. Incomplete show and season play counts differed on 189 parents. Three list positions pointed to a parent instead of the anthology season. Exclude that path from adoption. The fixed catalogue comparison removes those differences by design.

## Combined initial import in the application

The worker now uses bounded groups of fresh observations. The 5,900-call result above belongs to the fixed-catalogue prototype. The original recording lacked untracked seasons. The December 12 replay above covers the full returned season inventories.

[Worker comparison](trakt-bootstrap-staggered40.json) covers the nine saved complete-parent demos, each cold and repeated, and two additional mixed workloads. Each mixed case covers an empty database, a forced repeat, an unchanged scheduled poll, a new watch and edited rating, and a final unchanged poll. All 28 comparisons matched on facts, aliases, provider links, sync values, projections, counts and import outcomes. Both mixed workloads also check ordered list membership, resume position and the edited rating. The larger case includes 1,200 episodes across 100 seasons and 1,210 list positions. The real queue test uses an injected list failure, two short history pages and an empty terminal page. It checks durable resumption and successful completion without a duplicate play.

Run the mixed fixtures with `cold-matrix.ts` and workloads `combined combined-large` on a disposable local PostgreSQL instance. Set `COAST_COLD_MANUAL=1` to exercise the per-category control. The worker comparison excludes scheduler wait and real provider latency.

## Import behaviour

- Linking an account starts one job for selected tracking and personal lists. A lists-only connection retains its own job. Each selected feed has its own activity fence, ordered observations and committed cursor. The worker saves up to eight pages or 1,000 observations together, stopping after two seconds between pages. History continues through an empty page. A failed closing activity check leaves the cursor before the uncommitted pages.
- The plan is rebuilt from unapplied stage ordinals. A large history gets an early history and resume window before slower feeds. Catalogue slices cover up to 250 records and 40 distinct roots. Private writes span up to 750 distinct items and 1,800 references, with a 750-record limit per source. Oversized runs can continue from committed ordinals. Original list positions and individual watch timestamps remain independent of processing order.
- If a complete guide cannot supply a specific episode, the worker suppresses another refresh of that exact show and episode for five minutes. A local match still wins immediately. A different missing ID can trigger its own repair. Failed requests never establish an absence.
- Fresh movie batches share collection parents. Fresh show batches reserve the parent and all season and episode identities, publishing full guides in bounded writes. Existing series and episode aliases are verified as a set. Only incoming Trakt episodes gain Trakt aliases. Ambiguous or anthology matches take the ordinary resolver path.
- Exact stored remote and agreed values serve as per-item fingerprints. The importer also checks current local values, provider identity, outstanding conflicts and permissions. Each category retains its own completeness fence. History and resume positions can become available before collection, ratings and lists. Whole-account completion waits for every selected feed.
- For a fresh positive batch, private events, account links, projections, sync values and staging receipts commit together. Retries and follow-ups can acknowledge exact observations without rewriting them. Conflicts, removals, generated collections, pending changes, additional destinations or webhooks can require ordinary reconciliation. A mixed batch can therefore still be expensive.
- Independent recurring and manual jobs retain their scopes. The first successful combined import satisfies both initial schedule checkpoints. Fresh dropped shows can share the private write when no prior state or queue needs reconciliation. Existing decisions, conflicting changes and rewatch boundaries retain the regular reconciler.
- History must still reach an empty page. Changing activity can preserve positive observations while withholding absence cleanup and requiring a stable recheck. Early availability does not mark the entire import complete.

## Repeatable import comparisons

[Three-run medians from the ordinary app importer](synthetic-staggered40.json) use synthetic providers with 80 ms latency, a fresh database for each case and a second import on the same database. The baseline ran earlier. A follow-up here means rechecking unchanged records, which may still require provider inventory reads.

| Case | Cold before → after | Cold SQL before → after | Follow-up SQL before → after |
| --- | ---: | ---: | ---: |
| 12 movies | 3,923 → 573 ms | 933 → 75 | 282 → 46 |
| 24 episodes | 1,566 → 317 ms | 2,521 → 246 | 525 → 46 |
| 400 episodes | 12,530 → 6,300 ms | 40,967 → 3,389 | 8,131 → 149 |
| Repeat plays | 748 → 398 ms | 2,287 → 465 | 1,008 → 55 |
| Show across categories | 2,367 → 465 ms | 3,733 → 650 | 1,199 → 273 |

All 30 paired measurements retained the same watch facts, dated links, provider aliases, sync values and event counts. A projection bug explained the state differences. Discovering new episodes made a previously complete show incomplete, then completing that slice added a spurious play. Trakt rollups now use the minimum episode play count when complete, preserving any larger historical count. The 400-episode fixture yields one series play, and a separate regression checks that another complete pass counts twice. No existing historical counts are rewritten.

## Original cold-import baseline

The full actual-source Trakt baseline completed at 21:59:32 UTC in **92m 54.5s**: tracking 62m 50s, lists 30m 04s. It processed 50,093 shared catalogue works, 19,929 watches and all 23 lists; these are different units, not 50,093 newly watched titles. The complete stable history census contained 20,017 exact plays; unmatched metadata prevented 88 from becoming imported watches. Tracking reported 121 unmatched observations and lists seven, representing 125 distinct catalogue issues overall, with zero conflicts. [Sanitized full baseline](real-trakt-cold-baseline.json). It starts with a migrated, empty catalogue/history database, seeded only with the already-approved admin source configuration. At the user's request, the queued full Jellyfin baseline is cancelled so deep benchmarking can focus on Trakt; small synthetic Jellyfin delta checks remain useful coverage for shared changes. Native provider transport, metadata matching/import, staging, activity fences and reconciliation run normally; the driver resumes committed yields immediately, so normal queue claim/poll gaps are excluded. A GET/HEAD-only allowlist prevents remote mutations. Successful public/source response versions are captured privately for later strict offline replay. Missing captures must fail the comparison rather than become fabricated missing titles.

The Trakt baseline exposed one full-census restart following a changed episode watched stamp, one upstream 429, and three subsequent **local queue-deadline expiries** during that cooldown. Those three are not upstream HTTP 503 responses. The current candidate releases work immediately when a known upstream cooldown exceeds its queue deadline, reports an unsent deferral separately, and retains the authoritative retry time. Worker tests verify rescheduling and unchanged webhook attempt budgets for requests that were never sent.

The baseline made **4,371,020 client SQL calls**: 4,129,000 unsafe-query calls, 24,051 tagged calls and 217,969 transaction starts. These are not provider requests, and the counter does not enumerate PostgreSQL's internal trigger statements. External HTTP totaled 12,120 requests: 926 Trakt and 11,194 TMDB. Capture retained 785 MB of decoded response bodies privately; overlapping async capture time is not additive serial overhead. No source writes, outbound jobs or capture failures occurred.

Post-completion PostgreSQL statistics recorded 820,145 inserts, 933,873 updates and 254,653 deletes, including setup and staging cleanup. Revision bookkeeping alone included 395,926 `content_revisions` updates and 219,275 `content_revision_changes` updates. The existing revision mechanism already deduplicates scope/domain changes within each transaction; many tiny commits lose that benefit. These statistics identify a batching opportunity, not proof that every revision write is unnecessary. [Per-table counters and limits](real-trakt-cold-table-writes.json).

The app used 572 CPU seconds and peaked near 131 MiB RSS. A PostgreSQL-only sampling window beginning mid-import averaged 10.5% of its allocated two CPU cores and peaked near 1.22 GiB. Foreground `SELECT 1` p95 was 0.823 ms; this is not endpoint or UI latency. Network pacing, round trips and repeated work dominate this baseline more than CPU saturation.

A separate four-GET sample confirmed Trakt honors `limit=250`. A 250-record basic page was 124,991 decoded bytes versus 703,576 with `extended=full` (~82% less). Exact play IDs, timestamps, leaf/parent IDs and episode numbering remained present in sampled rows; runtimes disappeared entirely. The later header count differed from the earlier frozen census, so these newer pages never replaced the comparison dataset. This is a bounded payload/schema sample, not a full timing benchmark. Runtime fallbacks and safe page-size transitions must be addressed before changing production reads. [Actual payload sample](real-trakt-history-payloads.json).

Other measured local reductions, pending full paired comparisons:

| Actual fixture path | Baseline | Candidate | Boundary |
| --- | ---: | ---: | --- |
| Four-alias identity ingest, cold | 19 SQL calls | 10 | Batch exact aliases and sorted advisory locks; ordinary identity/conflict rules retained |
| Four-alias identity ingest, existing | 17 SQL calls | 8 | Same fixture, repeated import |
| Movie complete-snapshot publication | 2 writes | 1 | Avoid publishing the identical movie snapshot/features twice |
| Local history/progress/ratings/status/watchlist value | 2 SQL calls | 1 | Music count/removal semantics preserved |
| Clean history/progress/ratings reconciliation | 11 SQL calls | 8 | Fresh agreement reads and callbacks retained; conflict preference loaded only when needed |
| Import with no other connected destination | Repeated capability/identity/projection reads | 1 destination query | Actual recipients keep normal permission, identity and durable-intent checks |

The Trakt resolver reuses its configuration/matcher within each chunk, single-flights identical root imports, and retains only definitive 404/410 failures in a bounded chunk-local cache. Authentication, rate-limit and outage failures remain retryable. An existing verified movie or series can accept a Trakt alias regardless of snapshot age, language, region or detail version. Exclusions, incompatible external identities and anthology resolution retain their verification paths. A missing child puts the affected season in the staged batch for targeted loading. A transient failure leaves the observation pending for retry. A definitive miss remains visible in catalogue review.

## Grouping the actual import

The [frozen account planner](real-trakt-grouped-plan.json) organized 57,927 references from 50,738 personal observations and 7,189 members across 23 lists in 188 ms in one run. It verified the original ordered history ID and timestamp digest and retained all 20,017 play IDs. The timer covers planning after decoding. There were no network requests or database writes. Grouping identifies candidates for matching. It does not establish a TMDB match or prove successful import.

| First use of each title | Movies | Shows | Total |
| --- | ---: | ---: | ---: |
| Current playback positions | 2 | 3 | 5 |
| Additional watch history | 688 | 556 | 1,244 |
| Additional collection | 1,312 | 622 | 1,934 |
| Other personal categories | 0 | 3 | 3 |
| Only appears on lists | 2,007 | 2,911 | 4,918 |
| All | 4,009 | 4,095 | 8,104 |

**60.7% of titles appear only on lists.** Only 1,249 titles are needed for playback positions and history. Schedule those metadata reads first and share results with the other categories. Schedule list-only metadata later, preserving the complete member order and atomic list publication. Keep the full successful sync requirement. This prioritisation is a proposal. It could improve time to the first usable results without reducing the total number of unique titles.

At a 250 ms start interval, 8,100 distinct movie/show roots with TMDB IDs alone would occupy roughly 34 minutes if each requires one uncached detail read. Extra seasons, lookups, retries, missing titles, Trakt pagination and writes can change the total. A single uncached movie still needs one detail response. Merely adding workers cannot beat that request budget.

## Earlier grouped prototype on generated data

[All measured variants](grouped-cold-benchmark.json) use three fresh migrated PostgreSQL databases per case and variant. Each run includes a cold import and a forced follow-up. Times are medians. Reads below are simulated TMDB requests with 80 ms latency. Simulated Trakt pages have no pacing. SQL counts exclude native transaction starts, unlike the full baseline above. The grouped column uses the existing 250 ms start interval. Only the isolated experiment uses the batch writer.

| Workload | Original → grouped | SQL calls | TMDB reads | Follow-up SQL |
| --- | ---: | ---: | ---: | ---: |
| 12 movies | 3,923 → 3,018 ms | 933 → 139 | 12 → 12 | 282 → 50 |
| 24 episodes | 1,567 → 314 ms | 2,521 → 255 | 3 → 1 | 525 → 50 |
| 400 episodes | 12,530 → 1,777 ms | 40,967 → 2,866 | 35 → 4 | 8,131 → 89 |
| 48 plays of one movie | 749 → 208 ms | 2,287 → 83 | 1 → 1 | 1,008 → 50 |
| 24 watches, 24 collected, 6 ratings, 2 watchlist | 2,368 → 441 ms | 3,733 → 556 | 3 → 1 | 1,199 → 267 |

All follow-ups made zero TMDB reads. The 400-episode follow-up took 132 ms versus 970 ms. Cold app CPU fell from 2,746 ms to 602 ms and median peak process RSS from 77 to 73 MiB. The first visible watch took **longer** on that show, 1,589 ms versus 571 ms, because publication waited for the group. The first movie appeared at 182 ms versus 207 ms. The probe samples every 25 ms. Committing partial shows earlier would require a safe way to defer completion until all episodes are known.

With the simulated start interval reduced to 50 ms, movies fell to 1,035 ms and peaked at two simultaneous reads. The large show took 1,846 ms and peaked at one. There is no evidence to raise live limits from this experiment. The large show's remaining SQL includes 384 advisory lock calls and repeated work establishing the first episode of each season. Batch ordered lock acquisition and season setup are better candidates for that workload.

The comparison checks exact watch facts, dated provider links, sync values, aliases, counts and observed tracking state across cold and repeated runs. One explicit difference is the parent play count. In the incremental baseline each episode could complete the growing catalogue again. A single pass through 400 episodes produced 400 show plays. Publishing all referenced episodes before projecting their parent produced one, preserving all 400 episode watches. Multiple actual complete rewatches, partial seasons and anthology remaps still need dedicated validation. The prototype saves TMDB snapshots and Trakt aliases, so it does not guarantee equivalent secondary metadata.

The early prototype only planned the frozen account. The later app benchmark uses fresh provider reads. The initial capture omitted unsuccessful TMDB response bodies. Strict replay must stop on any missing read, including previously unseen bundled requests. Never infer a missing response from a catalogue issue. The original **92m 54.5s** remains the only full account measurement.

### TMDB pacing and bursts

One bounded public test used the isolated TMDB transport, 25 ms spacing and four concurrent reads. All 40 movie detail GETs succeeded in 1,617 ms with 33.1 starts/s from first to last dispatch and a peak of 35 in one second. This short sample cannot establish safety at a sustained 40/s. [TMDB describes an approximate upper limit](https://developer.themoviedb.org/docs/rate-limiting) and asks clients to respect 429 responses. The following bursts ran **only against simulated responses**.

| Cold movie import | 12 movies | 48 movies |
| --- | ---: | ---: |
| Small groups at 20/s | 1,061 ms | 3,627 ms |
| Small groups at 40/s | 861 ms | 2,764 ms |
| Queue 40, pace at 25 ms, four in flight | 570 ms | 1,646 ms |
| Launch 40 together, resume one second after dispatch | 225 ms | 1,247 ms |
| Launch 40 together, pause one second after the group finishes | 212 ms | 1,383 ms |

Medians from three fresh database runs each at 80 ms simulated response latency. The small groups publish the first movie separately and then process four at a time. Larger groups also batch local writes, reducing 48-movie SQL calls from 286 to 110. Waiting for that full paced group delays the first saved watch from 182 ms to 1,279 ms. The two burst strategies do identical work below 40 titles. The difference on 12 titles reflects run variation. All variants preserved watch, link, value, state and identity fingerprints throughout both cold and warm runs.

In separate queue simulations with 80 background reads and one interactive read arriving 50, 217, 463, 714 or 948 ms after first dispatch, median interactive queue delay was 11 ms paced versus 537 ms in bursts. Total median elapsed was 2,143 versus 2,085 ms. Two burst runs reached 41 starts in a rolling second due to boundary timing. Recommend grouping database writes independently from HTTP dispatch, preserving priority for interactive reads, tracking rolling starts and respecting shared cooldowns. Those burst experiments left the app unchanged. The current implementation caps actual starts in a rolling window and retains the priority queue.

### Experiment boundaries

TMDB supplies shared, generic movie/show/season/episode metadata. Trakt supplies personal watched occurrences, dates, collection, ratings, watchlist and lists. Grouping must not confuse the two or fetch the same generic metadata again for every personal observation.

The isolated experiment organizes enabled source observations into stable movie/show groups, imports each unique generic metadata target with bounded concurrency, and applies combined personal observations once their canonical identities are ready. TMDB season paths can be appended within a shared 20-item request budget; season credits and root extras also consume append slots. A separate three-GET check verified bundled seasons and credits against standalone responses for one two-season show. Credits appeared under separate root `season/N/credits` keys; appended seasons omitted numeric `id`, which matched the authoritative descriptor in the same root's `seasons[]`. Restoring that field and attaching the returned credits gave identical normalized season/episode metadata for both tested seasons. This is bounded schema evidence, not universal coverage or an elapsed-time speedup claim. [Actual append check](real-tmdb-season-appends.json). Large responses and shows need bounded packets/chunks.

The isolated planner's 12 pure tests / 64 assertions cover typed aliases, conflicting roots/leaves, required seasons including referenced season zero, distinct dated plays and ranked list references. It preserves raw observations rather than inventing arrival-order last-wins rules. Public groups that resolve to the same canonical Coast title must be coalesced before personal application. Lists remain one complete, atomic reconciliation after every member resolves.

The first title runs immediately. Later groups use up to four concurrent roots. Verified new episodes publish in batches of up to 64 after establishing a season through the ordinary matcher. Unused bundled responses stay scoped to the same group across worker yields. Contiguous resolved observations apply in source order in batches of up to 100. The private fast path handles only eligible new positive history and collection facts, with ordinary reconciliation for other cases. This remains isolated from the app.

The staged path groups watches across titles and preserves each play's source ID and timestamp. The user requested grouping on 12 December. Within an episode or movie, dated plays retain chronological order and the source ordinal breaks ties. The watched fallback hero, mixed Finished view and watch-only interest signals prefer actual watch dates. The importer keeps real ingestion timestamps. List membership order and rating ingestion retain their existing semantics.

## Shared follow-up and export work

- In the 40-title collection fixture, the unchanged scheduled repeat made one activity GET and six SQL calls. It made no matches, reconciliations or value writes. A removal took 67 SQL calls and one reconciliation. Adding the item back took 69 calls, one match and one reconciliation. Generated collection projections stay excluded.
- Synthetic inbound Trakt follow-ups verify one activity read and no history pages/matches when unchanged; a stable changed census matches only the new play and an exact removal preserves unrelated watch identities. Concurrent unchanged calls are covered. This does not claim every non-history category skips its census.
- Jellyfin targeted observations fetch only affected IDs and preserve unrelated records. Its existing favourite/watched delivery already checks equality; progress now uses the same millisecond normalization as reconciliation to avoid redundant writes. The completed synthetic retry/precision/reset sequence changed from six writes to two (initial position and explicit reset). This measurement preceded the instruction to stop further export testing.
- Steam playtest parent evidence now reuses a fresh shared public cache entry or a parent already returned in the same batch. Fifty-one children sharing a cached parent used two reader batches instead of four, with zero repeated parent reads instead of two. Cached evidence does not receive a new timestamp and does not establish ownership; expired evidence still refreshes. Existing ownership/achievement tests pass. These are reader-call counts, not measured real-Steam elapsed savings.
- Trakt non-history exports and resolved progress now stop after **fresh** reconciliation reports identical local/remote values. History still requires an exact play receipt. List and collection traversals reuse one scoped resolver, transferring the import-side configuration/single-flight behavior without storing mutable watch/account state.
- The last Trakt export edits are **code-reviewed only, not export-tested**, per the user's revised scope. Shared cooldown/queue, SQL and identity changes apply to both directions. Larger list/collection confirmation batching is deferred because it changes uncertain-delivery and concurrent-edit behavior, rather than merely removing repeated reads.

## Coverage and isolation

All **45 registered job kinds** have successful measurements of their engine or a shared engine function, mapped explicitly in [job-inventory.json](job-inventory.json). This is fixture coverage, not 45 equally sized live-provider benchmarks. [fixture-function-summary.json](fixture-function-summary.json) holds named spans; nested spans overlap and must not be summed, and different fixture sizes must not be ranked as if they were comparable workloads. A thrown span can be an intentional committed checkpoint yield, not a failed job.

The dedicated PostgreSQL 17.12 benchmark container has two CPUs and 2 GiB RAM. Every database case creates and drops its own migrated database. The app runs separately on a ten-core, 16 GiB Mac using Bun `1.4.4-canary.1+963452075`; production pins a different canary hash. This is not a colocated production hardware or power-consumption measurement.

The first attempt used the existing 1 GiB dev PostgreSQL server. That run exhausted its memory, killed a backend and recovered; its performance timings were discarded. Further load tests moved to the dedicated container. Live Coast was not stopped, configured, deployed or written to. Read-only aggregate diagnostics are the only live observation in these results.

The baseline database fixture sweep completed 982 passing cases and one backup-tool environment failure. The backup case then passed with matching PostgreSQL tools, giving 983 final passing cases across the suite set. Additional focused cases exercise actual member policy, game-credit publication/enrichment, catalogue scanning and the registered Trakt list-delete handler with synthetic adapters. Nonqueued checks cover backup scheduling, runtime evidence, retention, avatars and native reading extraction/cache admission. The native extractor rerun passed all 21 cases; no native skips are claimed as passes.

The user's real Trakt account is **read/import-only for this work**. Initially, real outbound validation was reserved for Dot's account. The later instruction is to stop further export tests entirely and transfer relevant import improvements by code review. Earlier completed write-path fixtures used generated responses and synthetic adapters; no benchmark changed either real account. A prior dev-copy Trakt initial import (not an empty-catalogue cold baseline) completed at 19:16 UTC with every export and recurring schedule off, no outbound intents, 20,014 distinct history observations and 29,564 collection observations. Its 44,803 applied changes are not a count of newly created watches. [Sanitized receipt](real-trakt-initial-import.json).

## Request scheduling experiment

Each cell is the median elapsed time over three repeats, including one foreground-priority probe. All work and provider latency in this matrix are generated; there are no remote writes or remote rate-limit guarantees. The candidate uses bounded overlapping reads with start spacing, while the baseline is serial completion spacing. The prototype is stored under `scripts/benchmarks` and is not imported by the app.

| Synthetic profile | Baseline serial | Start, cap 1 | Start, cap 2 | Start, cap 4 | Start, cap 8 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 80 ms latency, no interval, 21 operations | 1,697 ms | 1,697 ms | 890 ms | 486 ms | 243 ms |
| 400 ms latency, no interval, 21 operations | 8,425 ms | 8,420 ms | 4,411 ms | 2,407 ms | 1,203 ms |
| 700 ms latency, 260 ms interval, 13 operations | 12,241 ms | 9,114 ms | 4,907 ms | 3,832 ms | 3,828 ms |
| 700 ms latency, 650 ms interval, 13 operations | 16,923 ms | 9,113 ms | 8,512 ms | 8,509 ms | 8,512 ms |
| 250 ms latency, 100 ms interval, 17 operations | 5,878 ms | 4,267 ms | 2,261 ms | 1,863 ms | 1,864 ms |

The model's 650 ms Trakt interval and 100 ms TMDB interval are experimental profiles, not baseline production configuration (250 ms completion spacing for both). At a fixed interval, more slots stop helping when the rate budget already limits throughput. [75 raw samples](request-matrix.jsonl).

The control suites check priority/fairness, account context, reserved admission, cancellation, queue deadlines and cooldowns. Four extra parallel cases verify bounded inflight work, minimum start spacing, cooldowns while other requests are active, and foreground admission. These tests do not prove real provider rate compliance. The original serial runtime comparison used one request at a time. The current uncommitted candidate permits at most four TMDB GETs with the same start interval, preserving exclusive mutation barriers, admission reservations, cancellation, dispatch-time permissions and 429 cooldowns. Targeted transport checks cover these boundaries; this does not establish real provider rate compliance or a full-import speedup. A clean regenerated checkout also passed the catalogue benchmark and its seven existing regressions.

## Queue concurrency experiment

This runs the actual queue claim, account advisory locks, permission boundary and ten-session SQL pool against 24 generated jobs. Each job waits 60 ms and runs a ten-millisecond PostgreSQL transaction. A foreground `SELECT 1` probe runs at most once at a time. It is a framework workload, not a simulation of every actual job. The purpose is interactive so the reserved urgent worker can participate.

| Total workers | Independent-account batch median | Median of each run's foreground p95 | Single-account batch median |
| --- | ---: | ---: | ---: |
| 1 | 2,143 ms | 0.64 ms | 2,172 ms |
| 2 | 1,090 ms | 0.64 ms | 2,123 ms |
| 3 | 708 ms | 0.51 ms | 1,988 ms |
| 4 | 542 ms | 0.45 ms | 1,921 ms |
| 6 | 373 ms | 0.99 ms | 1,907 ms |
| 8 | 349 ms | 21.21 ms | 1,911 ms |
| 10 | 3/3 exceeded 12 s | unavailable | 1,897 ms |
| 12 | 3/3 exceeded 12 s | unavailable | 1,911 ms |

All completed cases applied all 24 jobs once. Single-account peak active work stayed at one; CPU rose with extra workers. Timeouts were bounded and their disposable databases were force-dropped. [48 raw samples](queue-matrix.jsonl).

During a bounded subset of the queue experiment, the PostgreSQL container peaked near 272 MiB of its 2 GiB limit. That sample does not cover all workloads or the app process. Per-case app CPU/RSS and event-loop measurements are in the raw matrix. [Resource boundary](queue-resource-summary.json), [local processing samples](local-processing.json).

## Actual provider observations

The TMDB comparison used eight known public movie external-ID endpoints, no metadata-cache lookup, identity assertions and three batches per variant in balanced order (48 GETs total). The first baseline batch included cold connection costs. The median result is promising but is only a bounded read test. [Prototype comparison](real-tmdb-read-pacing.json).

The live observation reads the newest twelve diagnostic segments, 18:15–19:46 UTC, 19,286 events. It contains aggregate provider/status timings and job kinds, no endpoint keys or credentials. Ordinary live Trakt writes in that window were existing user activity, not benchmark actions. A `job.complete` duration may cover only the final yielded chunk; it must not be reported as a full import's duration. [Live aggregates](live-observations.json).

## Provider budgets and concurrency boundaries

- Trakt's current standard-app documentation specifies 500 authenticated GETs per five minutes and one POST/PUT/DELETE per second, with dynamic rate-limit headers and Retry-After handling. Its public client/IP and authenticated buckets must not be treated as one globally adjustable HTTP cap. Coast's current completion gap is not an exact implementation of these budgets. [Trakt rate limiting](https://developer.trakt.tv/docs/rate-limiting).
- IGDB documents four requests per second and eight open requests. Concurrent POSTs to its read API need to be distinguished from provider mutations. [IGDB limits](https://api-docs.igdb.com/#rate-limits).
- TMDB documents an approximate upper limit around 40 requests per second, subject to change and 429 handling. The current rolling limit applies per origin within an app process. Shared upstream budgets across processes still depend on upstream feedback. [TMDB limits](https://developer.themoviedb.org/docs/rate-limiting).

Rate budgets, concurrent I/O slots and local CPU intensity are three separate controls. More workers cannot override any of them. No real concurrent Trakt export or removal test has run.

## Next implementation priorities

1. Measure a full follow-up when remote activity changes during an import. Keep complete stable coverage for removals and initial completion; interrupted work, new watches and reconnects must not weaken that proof.
2. Category-specific fences are implemented locally with required-field/global fallback tests. Real outbound/list mutation validation is not part of this pass under the later no-export-testing instruction. Benchmark repeated unchanged categories; remote activity checks, local conflicts, newly enabled categories and periodic census recovery need distinct treatment before skipping their inventories.
3. Introduce provider/method/account-aware rate budgets before overlapping Trakt requests. Preserve credential-generation checks after queue waits, 429 cooldowns and ordered writes. Benchmark read overlap separately from database mutation concurrency.
4. Profile remaining fallback batches before broadening the verified fresh-write path. Keep worker lease, account generation, authorization and idempotency receipts in the same commits. Catalogue scanning currently revisits user source data also used during imports; measure reuse rather than skip required records.
5. Size background concurrency conservatively. A useful starting experiment is one permanently reserved foreground worker and a background range of one to five workers, with the current three-worker behaviour as the normal baseline. Six total is an experimental envelope from this fixture, not a production guarantee. Leave SQL headroom for foreground reads, notifications, polling and transactions.
6. Admin intensity/adaptive admission is feasible, but not implemented. Evaluate foreground queue delay, active playback/requests, event-loop lag, database reservation pressure and cgroup CPU/memory pressure. Reduce only background admission during activity, recover slowly with hysteresis and respect independent provider limits. Host CPU alone and an active-user count are insufficient. Do not interrupt committed work, broaden permissions or raise the SQL pool without measurement.
7. Chunk-local definitive 404/410 reuse is implemented and fixture-tested. The wider public-read prefetch experiment remains isolated under scripts/benchmarks; measure large-response eviction/refetch and grouped show/season behavior before adopting it. Never cache authorization/rate/outage failures as missing media or share personal state through a public metadata cache.

## Reproducing without production data

Use the installed project Bun and PostgreSQL 17 tools. Create a dedicated local PostgreSQL server with disposable capacity; do not point load generators at live Coast or the dev database used by an active import.

```sh
# Actual queue framework, fresh migrated/dropped DB per case; local server only.
TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55433/postgres \
  bun scripts/benchmarks/job-performance/queue-matrix.ts

# Pure synthetic provider scheduling and bounded local processing.
bun scripts/benchmarks/job-performance/request-matrix.ts
bun scripts/benchmarks/job-performance/local-processing.ts
bun test scripts/benchmarks/job-performance/candidate-controls.test.ts \
  scripts/benchmarks/job-performance/candidate-parallel.test.ts

# Generate an instrumented committed-source checkout in a fresh output folder.
COAST_JOB_BENCH_OUTPUT=/private/tmp/coast-job-fixtures \
  bun scripts/benchmarks/job-performance/instrument-fixtures.ts
# From that generated baseline directory, run scripts/test-database.ts with
# TEST_DATABASE_URL on the dedicated local server and COAST_JOB_BENCH_DIR set.
# Put matching pg_dump/pg_restore on PATH for the encrypted backup fixture.
```

The fixture instrumenter snapshots committed HEAD; it does not silently include uncommitted runtime changes. It applies [focused fixture additions](focused-fixtures.patch) only to the isolated checkout and adds a private benchmark lookup only there. Instrumentation is never imported by the app. Result paths default to ignored `.data-job-performance`; matrices overwrite their own named output, so use a different `COAST_JOB_BENCH_OUTPUT` when retaining separate runs. Queue cases reject non-benchmark database names and the driver accepts only local server hosts. Real credential-based comparisons are deliberately not automatic reproduction steps.

To measure the current app and a clean, dependency-equipped baseline checkout, point each command at the corresponding source root. These synthetic cases run the staged importer in a separate disposable database each time. Use the ordinary engine with the research flags unset. The earlier grouped transforms are historical experiments.

```bash
b=scripts/benchmarks/job-performance
d=/private/tmp/coast-cold-benchmark
export TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55434/postgres COAST_BENCH_REPEATS=3
cases=(movies show large-show repeated show-activity)
unset COAST_COLD_GROUP_MODE COAST_BENCH_APPEND
bun "$b/cold-matrix.ts" "$d/baseline" initial "${cases[@]}"
bun "$b/cold-matrix.ts" "$PWD" staggered40 "${cases[@]}"
```

For the prefetch research controls, generate disposable copies before running the tests. These scripts require the dependency-equipped baseline directory above.

```bash
work=$(mktemp -d "$d/app-controls-XXXXXX")
export COAST_COLD_NORMALIZED_SNAPSHOT="$work/normalized" COAST_COLD_PUBLIC_SNAPSHOT="$work/public"
bun "$b/cold-public-prefetch-candidate.ts" "$d/baseline" "$work/public"
bun "$b/cold-normalized-prefetch-candidate.ts" "$d/baseline" "$work/normalized"
bun test "$b"/*.test.ts
```
