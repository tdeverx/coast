# Job scheduling and progress

Provider schedules describe when work becomes due. `task-timing.ts` holds the shared pure rules used by the maintenance timer and the Jobs timing read model: feature and schedule gates, account opt-ins, selected shared sources, account completion evidence, active/idle live cadence, and Jellyfin full/recent metadata cadence. Metadata refresh retains record-specific SQL evidence because each title has its own refresh and retry time.

Jellyfin bootstrap is requested when an account connects; it has no recurring due time. Its completion imports personal activity and makes the account usable. A fresh completed per-library inventory can grant positive screen availability after the new account’s own permissions are verified, before its separate full user scan checks exhaustive access. Restricted item policies and stale/incomplete inventory use normal authenticated traversal. Jobs uses the import stage labels and `stageProcessed`/`stageTotal` counters for music and reconciliation, so later stages do not appear stuck at the screen-item count. Successful bootstrap text explicitly distinguishes that partial import from full access coverage.

Shared library metadata, server streams, and TMDB/IGDB recommendation tasks represent service-wide work. Personal imports, live observations, and Trakt recommendations retain their account and account-generation identity. An automatic timer selects the oldest due account for each task on a tick. Manual runs request every eligible account and reuse or promote its own pending/running work. Obsolete generations cannot block a new account generation. Account opt-outs remain effective for manual runs. A manual full-library request upgrades a pending recent scan to full, or records a full followup when that recent scan is already running.

Jobs shows one compact row per service/task in Running, Waiting, Needs attention, Upcoming or Manual. Individual account/generation jobs remain independent underneath. A task with running and waiting accounts appears once under Running; it moves to Waiting, Needs attention or its next schedule as work finishes. Running, waiting and attention counts cover all current-generation jobs, with only representative records returned for Details. The bounded individual-job diagnostics sample does not limit task totals or hide completed one-off tasks.

Account tasks show completed/eligible users, explicitly labelled as their latest runs. A user's most recent current-generation run must have succeeded to count as completed; pending, running, failed or cancelled latest runs remain incomplete. This is not a claimed batch completion count. Details separately show freshness: successful evidence within two schedule intervals.

Upcoming is ordered by next scheduled start. Manual contains tasks with no assessed automatic start; rows explain paused schedules, unavailable connections or configuration requirements. Run now, Prioritize, targeted Retry, Cancel waiting work, the source account of a shared Jellyfin task and Details use the existing action menu; detailed progress and error explanations are shown on request. Task controls target all matching current-generation jobs, independently of the displayed representatives. Failed accounts can retry while other accounts run or wait; duplicate active work for the same job identity is skipped. Cancellation affects pending and failed jobs, preserving running work and unrelated services. These requests preserve cooldown, backoff and account permission boundaries. Event-driven deliveries appear when requested rather than pretending to have a recurring timer.

The History tab and per-task history dialogs are removed. Each task shows its last terminal run time and result, read independently of the bounded queue display and scoped to the current account generation. The persistent outbox job records remain retained by storage cleanup; removing history UI never deletes them. Diagnostic files retain their existing bounded rotation policy, so the permanent job record is the database outbox rather than an unbounded diagnostic file.


The recommendation scheduler uses the same task enablement and due functions. Shared recommendations use the latest completed service run; Trakt uses each connected account's completed run. A manual request can rerun a fresh account and cannot silently disappear behind another account's recommendation job. Recommendation refresh freezes its bounded selection (six shared seeds or two Trakt categories) before updating freshness. Each saved set advances the durable cursor and provides a safe yield boundary. Resume keeps the same selection even after taste or freshness changes, and current-account and worker-lease checks fence publication.

Shared TMDB refresh retains its finite selection of at most 100 title/region pairs and each completed cursor in `_checkpoint`, including forced batches. Titles refresh sequentially and yield after replay-safe progress; a resume cannot reselect the first records as their timestamps change. Individual missing records retain retry evidence without stopping other records. Run now requests this bounded batch, not a force-refresh of the entire catalogue.

User catalogue recovery remains a metadata-only task even when personal imports are disabled. It reads only direct remote references and never removes personal relationships. Queued scans retain their next category/page or activity-filter offset, and one bounded list page plus its list/item cursor, in `_checkpoint`. The cursor advances after that page's positive metadata references have committed; `jobCheckpoint` can then release the worker lane. Direct helper calls finish normally. Jellyfin catalogue reads the union of played, resumable and favourite server filters, skips roots already mapped to shared TMDB identities, and hydrates unknown accessible roots in authenticated batches of at most 100. Missing individual roots are omitted without inferring a removal.

Focused verification:

- `bun test tests/catalogue-maintenance.test.ts` checks remote categories, filtered/batched root hydration, missing roots, source cursor resume and failed-save boundaries.
- `TEST_DATABASE_URL=<disposable-database-capable-url> bun scripts/test-database.ts catalogue-cursor-db.test.ts catalogue-maintenance-db.test.ts catalogue-roots-db.test.ts` checks committed metadata, durable cursor/yield and purpose preservation in isolated databases.
- `TEST_DATABASE_URL=<disposable-database-capable-url> bun scripts/test-database.ts maintenance-runner-db.test.ts provider-recommendations-db.test.ts seerr-account-scope-db.test.ts` checks displayed eligibility versus claiming, retained recommendation selections, cancellation and account-generation publication fences.
- `bun test tests/task-timing.test.ts` checks eligibility, completion evidence, due times, stage text and waiting labels without a database.
- `TEST_DATABASE_URL=<disposable-database-capable-url> bun scripts/test-database.ts task-timing-db.test.ts job-task-summary-db.test.ts maintenance-db.test.ts` creates isolated databases, runs migrations and fixtures, then removes the test databases. It checks timer/read-model agreement, manual reuse/promotion, account identity, generation changes, recommendation cadence, totals beyond display limits, retained one-off results and task-wide retry/cancellation.

These tests establish scheduling and presentation behavior. They do not measure live Jellyfin performance or prove deployed-server coverage.

Companion-aware Jellyfin scheduling and recovery are documented in [Jellyfin companion updates](jellyfin-companion.md). A caught-up feed replaces separate native live polls and queues targeted item jobs; initial imports and periodic full reconciliation remain. Both Jobs and the timer use the same health, source-generation and due rules.

## Work without a queue, and what goes on right now

Ten kinds of upkeep run in the application itself, not in the queue: artwork copies, worlds, letters and newsletters, webhooks, accesses that run out, followed shows, reported problems, regular notes, clean-up, and the statistics that wait to be counted. `src/lib/server/automations/rounds.server.ts` is the one place that starts them. The maintenance timer asks it once a minute which of them are due. Their switches and intervals are in the `automation-rounds` setting, and when each last ended is in `automation-rounds-ended`, so a restart keeps a long interval. A failed round with an interval waits ten minutes before it tries again. A round leaves a line under its automation only when it did something, failed, or was started by hand; the newest 50 are kept for each. Choosing pictures, marking arrivals and ending "Busy" belong to nobody's switch and always run. Clean-up clears records and pictures nothing uses any more and then gives the room back; nothing waits for it.

Matches between a person and a title (`taste.refresh`) and game details (`igdb.*`) stay in the queue. Each keeps its timing where the scheduler already reads it: `taste-refresh`, and `libraryEnabled` in the schedule of the IGDB service, which leaves its recommendations alone.

All of them open on the automations canvas like any other task. Letters, webhooks, accesses, followed shows, reported problems and regular notes start when something happens, so they have a starting block of their own instead of an interval, and these blocks can't start an automation someone makes. Accesses that run out and clean-up can't be turned off.

The library's starting block (`scan`) also holds how often everything is read again, which is `fullIntervalHours` of the Jellyfin service: in between, a scan only takes what changed. The backup's (`nightly`) holds its time and the time zone that time goes by. Both blocks start nothing else, and a copy of such a task gets the ordinary `every` or `time` instead.

A queued job carries `_startedAt` from its first claim until it succeeds, fails or is recovered. It survives yields, so the time shown is that of the whole job and not of its last part. `running.server.ts` puts jobs, rounds and backups together for `GET /api/v1/admin/automations/running`, which Backstage shows under Now: what goes on, what failed, what comes next, and how many runs wait.

### Slower tasks

A queued job works in pieces of ten seconds at most and then yields (`jobCheckpoint`). A slow one (`pace.server.ts`) rests after each piece for three times as long as the piece took, between five seconds and a minute, and only one slow job is at it at a time. So a task takes about a quarter of the time it otherwise would, and the rest of the queue goes on as before.

- "Run a task" marks the jobs it starts (`_pace`): always slow, or slow while somebody watches. A task that goes in one piece, like a backup or artwork copies, always runs at full speed, and the automation says so.
- "Slow all tasks down" is kept in `system_settings` as `automation-pace` and holds for everything Coast schedules itself, never for what someone started by hand, live activity, changes from Jellyfin, emails or webhooks. Set to "A stop", scheduled jobs stay on the queue and nothing new is scheduled. It ends once nobody watches any more, when its time is up, or when its automation is turned off. Backups go on in any case.

- `TEST_DATABASE_URL=<disposable-database-capable-url> bun scripts/test-database.ts automation-pace-db.test.ts` checks this against the real queue.
- `TEST_DATABASE_URL=<disposable-database-capable-url> bun scripts/test-database.ts automation-tasks-db.test.ts` checks these timings, the locked and event-started tasks, waiting until it's quiet, the time a job keeps across yields, and the running view.

## Jobs in Backstage

**Backstage → Automations → Jobs** lists the background jobs of the server, one row for each kind and state, with the last error of whatever failed or is tried again and the moment it goes on. Whoever may change services can retry, move up or cancel all of a row at once, or one job alone. It uses the commands of the classic Jobs page (`/api/v1/queue/tasks`), so their rules are the same. **Library → Titles without a match** (`GET /api/v1/admin/unmatched`) lists what Jellyfin and Trakt have that Coast could not place, and why.

## What automations notice of playback, and asking again

`engine.server.ts` looks once a minute, so playing itself costs nothing more. A viewing starts once, whichever sessions it went through as its quality changed (`viewing_id`). It stops when its last session ended, or when nothing was heard from it for five minutes. A pause isn't a stop, and neither is going on with something else right away, like the next episode. "Someone starts or stops watching" says which of the two it is for, and one saved before that choice existed keeps starting only as someone begins.

"Keep it for later" puts its run down for as many days as it is set to, and then goes back to the question it came from, as another round of the same run. It ends when somebody watched the title meanwhile or when the request is no longer there. While the question is open, someone else watching the title gives as long again from when they last did.

- `TEST_DATABASE_URL=<disposable-database-capable-url> bun scripts/test-database.ts automation-again-db.test.ts` checks both.

Someone watching through a shared link doesn't set it off: the link belongs to whoever shared it, and they aren't watching.

Coast removes no files itself. The ready-made "Unwatched titles" asks whoever requested a title, and when they let it go or don't answer, admins get a note with the title and take care of it themselves. It comes in "Try out", which only writes down what it would do. "Remove it" is a step Coast can't do yet, and leaves out.

## What else starts, checks and waits

`moments.server.ts` reads back what happened, once a minute, from what the database keeps anyway: a title that can be played, arrived or comes out today; something watched, finished, dropped or rated; a request that was answered, is ready or got stuck; the server getting busy or quiet; someone new, a new device, a friend request or a recommendation; and a service that needs signing in. Nothing people do waits for it. It looks a quarter of an hour back, so an automation that was just turned on also starts for that, and each thing starts an automation once.

- An import starts nothing: what was watched or dropped long ago, ratings from elsewhere, what a new server brings on its first day, and requests that were ready before someone connected Seerr.
- "A title can be played" goes by when it was there for the owner (`availability.since`, kept by a database trigger), not by when its file arrived. A file can lie on the server for weeks before Coast finds out what it is. What was there before Coast kept that has no time, so an update starts nothing.
- Episodes that come together are one note that says what they are: all of a season, the first of a new one, or how many. A show waits for that until nothing of it came for ten minutes, or an hour at the most. The note opens the show, and a single episode opens itself.
- Something that was away for less than a day, and another file of what was there already, are no news. More than three titles that are back at once are a drive that was away, and start nothing either.
- Episodes of one show count once a day, a whole season marked at once counts once, and a show is finished with the last episode someone hadn't seen.
- "A new episode airs" starts from 9 in the morning, by the clock of the server, because Coast knows the day and not the hour.
- "Only what I follow" means the owner: shows they are in or keep for later, without what they dropped.
- A server is quiet since the last moment more streams played than are set. That is read from the sessions, so a restart doesn't start it over.

`checks.server.ts` holds the checks that only look something up. What Coast doesn't know, like the age a title suits, takes the way "Otherwise". "Bandwidth is left" goes by the limit in "Share the bandwidth" and says yes while nothing shares it. A check of the title, like "They saw it already", is about whoever set it off, or the owner when it is about nobody.

"Ask them yes or no" puts its words in a note with two answers. "Try what failed again" takes the failed tasks Coast ran by itself in the last day, never what someone did by hand. A few blocks still say "Not yet", because Coast has nothing to do them with: they are listed by `cannot` in `hooked.ts`.

Lists, trouble that was solved and disagreements with Trakt keep no time of their own, so the last look at them is kept in memory: a restart starts nothing, and more than 50 at once on a list count as an import.

### What an automation does elsewhere

`acts.server.ts` holds what an automation does through the rest of Coast: lists, a rewatch, requests, followed shows, the limit for streams, settings, worlds, other automations, recommendations, parties, access, groups, accounts, emails and webhooks. Each calls the same function as doing it by hand, for the owner or for whoever it is about, and can be done again without doing it twice.

- What a step names (a list, a world, an automation, a friend, a group) is chosen from what the admin who sets it may see (`names.server.ts`). Setting one up takes the same access as doing it by hand, and a step someone else set stays as it is.
- A locked automation is only turned on or off by another locked one. Suspending an account needs a question before it.
- An email only goes to people who chose emails from automations. A webhook names titles and never people.
- "Ask friends who is in", "Plan a movie night" and "Start a party" go to the owner's friends who have parties and planning, at most 15, and only the owner sets them up. Each friend answers by themselves, and the run goes on once enough are in or no longer can be. The two parties go to whoever said yes before them, and otherwise to everyone. Without a title a movie night takes an unwatched movie from their lists, then from the owner's. Coast can't press play for anyone, so "Start a party" asks for right now and reminds the owner to open it.
- "Make an invite" names a group, ends after 1 to 30 days and is for 1 to 50 people. Setting it up takes the right to change People. The link is never kept: a note leads those admins to the invite, where they make one. While an invite of the same automation is open, no other is made.
- "Set the season" and "Remove it" are still marked "Not yet".
- `TEST_DATABASE_URL=<disposable-database-capable-url> bun scripts/test-database.ts automation-acts-db.test.ts` checks these.

- `TEST_DATABASE_URL=<disposable-database-capable-url> bun scripts/test-database.ts automation-moments-db.test.ts` checks all of these.

## Sharing the bandwidth, and stopping a stream

"Share the bandwidth" (`bandwidth.server.ts`) counts while its automation is on and does things by itself. In "Try out" it writes down who would have got how much, and in "Asks first" it only looks too, because a yes to one stream is no yes to every stream after it. It has to come after "Someone starts or stops watching", with nothing between but notes and the checks of hours, streams, title and standing. When several automations share, the first one counts.

Each stream keeps three numbers on its session: what it would play at alone (`wanted_bitrate`), its part (`shared_bitrate`) and what it was started with (`max_bitrate`). Parts are worked out once a minute and as someone starts or stops, over everyone heard from in the last two minutes, or paused for less than ten.

- A new stream starts under its part. When everything is taken and "New ones wait" is set, it is refused with a sentence that says so. Whoever watches already never waits: they get the least.
- A stream that plays hears in the answer to its progress report that it should change (`change`: `now` or `pause`), as "Changes a stream" says: right away, a moment after the next pause or skip, or never. It goes down when its part is 5% less and up when it is 25% more, so that it doesn't change for nothing. The player changes it like another quality and stays with what the person picked. One that fails goes on as it was and isn't asked again.
- What Jellyfin can't make smaller plays as it is, and so do parties and shared links. They count as used, and nobody else gets their bandwidth.
- People at home are left out unless that is switched off: a private address, with no proxy naming a public one. Behind a proxy that names nobody, everyone looks like they are at home, and a device with a public IPv6 address looks like it is outside. See [deployment](deployment.md#people-at-home-behind-a-proxy).

"Stop their stream" ends the viewing on the server as if they had stopped it, so their place is kept. The player closes at its next report (`ended`), within about ten seconds, and they get a note. It doesn't keep them from starting again.

- `TEST_DATABASE_URL=<disposable-database-capable-url> bun scripts/test-database.ts automation-bandwidth-db.test.ts` checks the parts, full and at home, starting and changing against a made-up Jellyfin, and stopping. `bun test tests/automations-share.test.ts` checks how it is divided.
