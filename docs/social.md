# Social features — agreed target

Recorded 1 October 2026. The user subsequently authorized implementation of this social target. Deferred passes remain roadmap work. Existing UI components and design remain the foundation.

## First pass

- Mutual Coast friendships, with requests, acceptance, decline, cancellation and removal. Add by exact case-insensitive username; no directory, user search, suggested people or following. Preserve username uniqueness and canonical spelling. Relationships belong to the Coast installation, independently of provider accounts.
- Profile privacy is configured in user settings in the first pass, including shared sections/activity categories. The audience defaults to Friends only, with Public and Private options. Social features and supported presence sharing default on with opt-outs, subject to that audience. Eye controls on profile row headers are deferred to the second pass.
- A friends activity feed covering meaningful watches, listens, game activity, ratings, favourites and supported personal relationship changes. Group episode runs and album activity. Historical imports above the accepted starting threshold of 20 newly imported activity events per batch become an import summary instead of flooding the feed. Preserve underlying event identities and real timestamps; server metadata scans are not personal activity.
- Lightweight reactions to both feed entries and works, using shared work identities across supported media. Start with a small emoji set and one reaction per person per target; changing the emoji replaces the prior reaction, and removing it clears the reaction. No comments, reviews, mentions or spoiler controls in this pass.
- Friend avatars with a +X overflow count on posters/cards, plus friend activity/progress and ratings on media detail pages. In the first pass, a head means the friend has any meaningful personal relationship to the work that is visible to this viewer; it does not mean completion. Metadata presence and empty tracking rows do not qualify. Clear distinctions between relationship/progress/completion meanings and their visual treatments are a second pass requiring manual design approval; do not invent them during implementation. Written reviews remain conditional on a later comments/reviews pass.
- Watching/listening-now presence through actual playback or an explicit manual check-in, enabled by default with an opt-out and governed by profile audience. Explicitly support Trakt API scrobbling for supported screen items. Extend the existing Trakt adapter/outbox scrobble path rather than building another delivery system; preserve connection/account provenance and existing export preferences. Support incoming and outgoing live Trakt events. Manual check-ins follow Trakt behavior, including becoming watched after the runtime elapses unless cancelled; automatic playback uses scrobble start/pause/stop semantics. Apply supported semantics to each concrete media model, without fabricating measured played time for a manual check-in. Presence expires when playback/check-in ends and must not be inferred from an old in-progress tracking row. Support for other media follows their actual activity/session capabilities.
- Friend insights: popular titles, recent discoveries and friend recommendations, shared interests, progress comparisons and overlap. Include a friend taste score, not taste-based user discovery. Calculations use shared data only; define the score, sample-size requirements and handling of sparse data before implementation.
- Send a title recommendation to a friend; receive it through the notification system. Include optional available-only recommendations, assessed using the recipient/viewer's own source access. First-pass responses are Save for later and Dismiss, with no notes (added since, see below). Movie-night acceptance/decline and calendar scheduling belong to the roadmap.
- Extend existing notifications with structured types, destinations, filters, per-type preferences and supported responses for friend requests and recommendations. Responses operate on durable social records rather than treating a notification as the relationship itself. Existing administrator, request, playback and system notifications continue to work.

## Conversations and reviews

Only the writer and accepted friends can read a conversation, including on a public profile. Both accounts need Social and access to the medium. A private profile is owner-only. An administrator role or a shared home grants no additional access. Managed profiles cannot participate. Removing a friend or turning off a section also affects old messages. Messages respect profile details, activity and progress. Reviews respect details and ratings. Reactions have their own visibility check as well as the check on the message.

The server chooses the title and the place of a comment from the writer's own progress. A rewatch moves where you write. It preserves access to comments and reviews you already reached. An episode, track or recording has its own clock. Progress in another episode, another recording or a printed edition cannot substitute. A reply stays with its parent. For an unreached comment the only information returned is a count on its title. No words, message IDs, author, reactions or replies travel with that count.

The two audio players replace the seek position as they go. Migration 0142 keeps the furthest point and completion with that progress row when listening moves back. It starts with the position already on file. Earlier positions that were overwritten before the migration cannot be recovered. Removing the progress row removes its saved limits. For an album the selected release determines which tracks count.

One review per person and title shares the existing rating. Friends can see the stars straight away. They see any words and answers once they have finished the title. Finishing a linked audiobook counts as finishing the book for reviews. A show can grow after someone finished it: what was said at its end, and its reviews, open for whoever has seen every episode that was out when it was written. Plays counted on the show itself never open anything. Comments still belong to the page or recording where they were written. A rating alone does not create a review. Editing a review's stars keeps the words. Saving a review and changing the rating, its history and export intent are one transaction.

On the page of a movie, show or game each comment and review is a card of words without artwork. Words that go on past it end in “more”, and a press opens all of them in the sidebar. The row of reviews starts with what friends gave it, from two ratings on, and what TMDB, Trakt or Steam gave it. After the words of friends come those of people there. They are only read in Coast and lead to where they were written. What Trakt marks as a spoiler is not shown.

The Stats row on the page of a movie, show, album, book, comic or game puts your own numbers beside those of friends. A friend is only named there for what they share: when they saw or played something needs activity, how far they read needs progress, both for the dates of a book, and stars need ratings. Episodes nobody has begun keep their name and picture to themselves. Managed profiles and shared links do not have the row.

Only the writer can edit or delete a comment. An edit changes the words in place. Deleting a comment removes its words and reactions. If anyone answered, their replies keep the original place and audience. Each reply also respects its own writer's settings. Deleting the text of a review keeps the stars and answers. Removing the stars erases the text too, including during a bulk sync. Rating the title again cannot bring those words back.

Replying to someone else's message notifies the writer of the selected line in Activity, subject to their reaction notification preferences. The notice contains no message text. Coast checks access again when reading the notice and opens the same sidebar conversation as the title, Friends and profile cards.

## Clubs

A club is a few friends going through movies, shows, books, comics, games or music together, each at their own pace. It is under the same feature as the rest of Friends. Up to 16 people are in one, and it can be on eight things at once.

- **Getting in** is by invite, and everyone in it can ask their own friends, also those who are no friends of its owner. Until they join they see the name, who asked and how many people are in it. People in a club need not be friends with each other, and see each other's name and picture there.
- **Joining** lets the others see how far someone is in what the club is on, and the stars they gave it. A switch in the club turns that off. Nothing else of their history shows, and nothing said in a club reaches the feed of anyone outside it.
- **Comments** belong to one title in one club and follow the rule of every other comment: each stands at the place its writer had reached, and waits until the reader gets there. The **group chat** is apart from them and has no places.
- **What comes next** is one row in the order of votes. Anyone suggests something, with a reason if they like, and votes. Whoever leaves takes their votes along, and their suggestions nobody else voted for. Their words stay.
- **Evenings** are planned parties that belong to the club. Everyone in it can be asked, and who joins later is asked to those still to come. Someone who said no still sees them on the page of the club.
- **Running it** is up to its owner: the name, taking people out, and beginning and finishing things. The owner can let everyone do that, hand the club over, or end it, which removes all of it. When the owner leaves, whoever has been in it longest looks after it. A club nobody is left in is removed.

Clubs are the first row of Friends. The page of one is a single line like a universe: it opens at now, up is what was, down is what comes. Everything there is to set is in the sidebar. The code is in `src/lib/clubs` and `src/next/clubs`, and has no counterpart in the classic interface.

## Sending a title to a friend

A recommendation can carry up to 200 characters. Only the friend who gets it reads them, in the notice and under Sent to you. The notice itself holds no words: they come from the recommendation and leave with it. Sending the same title again while it waits replaces the words only if there are new ones.

The faces on a title open who has it, with what each of them did, and lead to their profiles. That list holds only what each friend shares with the reader.

## The top of a profile

The owner sets one picture, a poster wall or a colour from a picture. The picture picker uses the owner's enabled favourites in their saved order. A chosen picture keeps its work ID when the order changes. The top of the new profile does not follow recent activity. The owner can also change the introduction and whether to show the date, their friend count and what they are doing now. The last switch cannot override presence privacy.

Pictures selected here respect both the favourites section and the category. Cards use the viewer's own availability. Only the owner sees their Friends row and the lists they made. For You leaves those lists out, for everyone.

Someone without Social still has their own page, and nobody else can open it. It leaves out what needs friends: comments and reviews, nights together, the Friends row, and the switches for the friend count and what they are on. They can't open anybody else's page either, except that of a managed profile in their home. `GET /api/v1/profile/lately?username` answers the Lately row for both.

Profiles do not list mutual friends. A closed profile is read-only. A friend looking at it can see their existing connection, with no art, introduction or rows. They can ask to see it. That gives the owner one notice, at most one in 30 days from each friend, which leads to the privacy settings. It disappears once the profile is open or the friendship ends. Nobody hears that it was left unanswered.

Without a chosen picture and without favourites, the picture is the movie or show with the owner's highest rating, the oldest of those first. It follows the ratings section.

The owner can see their own profile as a friend does. The server decides what is shared for the friend who uses the most kinds of media, and every card stays the owner's own. Nothing about that friend, their progress or their settings is in the answer. Progress is left out there when only part of it is shared. A home member has the same visibility rules as any other account. Managed profiles can't use this view. Their own page has other rules: see [Homes](homes.md).

## Narrowing Friends and Activity

Friends can be narrowed by who, which kind, what they did and when, from the filter button in the search. The choices go to `GET /api/v1/social/feed`, so all of the past is searched and not only what the page has already. The choice stays for the visit.

Activity, and an administrator's activity in Backstage, can be narrowed by what it is about, which kind and when. It is a list of its own next to the usual one, so looking for something never marks anything as read. The choice is gone once Activity closes.

## Someone's history

`/profile/{username}?view=history` is everything someone watched, heard, read and played, newest first and by month, in the same grid as the library. Episodes of one show, songs of one album and sessions of one game on one day are one card. The reader's own time zone decides what a day is. It can be narrowed to a type, a genre, this month, this year or a year before, and to first times or repeats.

`GET /api/v1/profile/history?username&zone` answers it. The owner always sees their own. For anyone else the profile's audience, its history section and each category are checked, as on the profile itself, and it answers 404 when nothing of it is shared. Audiobooks that Coast couldn't match to a book are shown to their owner only.

## You and a friend

`/profile/{username}?view=alike` compares what two friends gave stars. “N% alike” at the top of a friend's profile leads there, and so does the button “You and” with their name. From top to bottom it has:

- Something for both: a movie or show neither has seen, by whoever would like it least, and first one that can be played. “New to both” stands there only when the friend shares what they watched and how far they are. Otherwise it says “New to you”.
- What both gave stars, from exactly the same to worlds apart. In each place the title with most to say about it stands large, with what both of them wrote.
- Their themes, each pulled to whoever likes it more. Both need stars for at least two titles of a theme.

`GET /api/v1/profile/alike?username` answers it, for accepted friends only. Each category counts when the friend shares their profile details, insights and ratings in it, and the reader has that category on. A friend's review follows the rules above: its stars are there straight away, its words once the reader has finished the title.

The reader's own match is the one they see everywhere. The friend's is worked out on the spot from the stars they share, and never read from their own match: that one also knows what they told Coast in private.

## Website access and profile audience

Administrators can choose an entirely private website, a private website with public profiles only, or public read-only browsing. Public-profile-only access permits shared profile links and their profile sections/images; Discover, Search, media details and the rest of the app require sign-in. The existing authenticated-only behavior is the private mode; enabling public access is an administrator choice. Public read access does not open registration or add user discovery.

Profile audiences default to Friends only and offer Public and Private. Public means visible to anyone allowed to read that surface under the administrator's website mode: signed-in users in private-site mode and anonymous visitors on designated public surfaces when public access is enabled. Friends-only information remains restricted to accepted friends, and Private remains owner-only. Public website mode does not override a user's audience or category opt-outs.

Anonymous access is read-only. Tracking, reactions, friendship requests, recommendations, notifications, playback and other account actions still require the appropriate authenticated permissions. Never expose personal source access, server inventory or owner-only data merely because trending or a profile can be read publicly. Define the explicit public route/API allowlist during implementation; do not relax authentication globally.

## Live activity freshness and administrator streams

The Friends panel displays episode activity as the show name and episode code (for example, `The Expanse — S01E03`), retaining the episode destination. Provider observations stay visible while their next scan is pending or running; a confirmed empty result or failed live scan clears them. A scan-cycle freshness window accounts for all eligible accounts on the service, with a 30-minute upper bound if workers stop returning. Trakt's own expiration also bounds ordinary observations. Failures do not create completed watches.

Administrators have an Active streams button in the account toolbar, with a cached count of active sessions (including paused playback). The Server streams job reads Jellyfin `/Sessions?ActiveWithinSeconds=120` once per server, every minute by default. Its source is a connected Coast administrator whose Jellyfin account also has administrator permissions; select another eligible source from the job’s menu if needed. Now / History use the shared MediaCard grid and display episode codes, playback position, client/device and playback method. Opening the panel and refreshing its cached data never request upstream sessions; Run server scan queues the existing durable job. Developer mode pauses automatic scans while manual runs remain available.

Server-session history starts when this job is enabled; it does not backfill imported watches. First/last observed timestamps and positions describe observations, not an exact playback start or proof of completion. A successful scan closes missing sessions and splits changes of media on the same device into separate records. A failed scan preserves the previous observations, reports the issue, and makes the count unknown rather than falsely showing zero. History uses bounded keyset pagination. Cancelled workers and old account generations cannot publish observations. This administrator-only inspection stores no credentials, IP addresses or media source paths and remains independent of friends' presence privacy.

## Live Trakt task

Add an independent live-account task to the existing Trakt service registration and Jobs interface. It checks each eligible linked account on an inactive interval, switches to a more frequent active interval when live activity is detected, and returns to the inactive interval when it ends. The actual interval values are still to be specified; use the existing scheduler rather than a separate polling engine.

Incoming current playback/check-in state and confirmed provider completion must be distinguished from old historical imports. Outgoing Coast playback scrobbles and supported manual check-ins use the existing durable delivery infrastructure. Honor per-account exchange settings, social presence opt-outs, task pause/manual-run behavior, service cooldowns, deduplication, retries, connection ordering and provider account generations. Avoid re-exporting imported provider events or recording duplicate completions. Do not infer that a failed poll means a watch completed; presence needs bounded expiry and explicit source freshness. Historical tracking import, list import and live polling remain distinct tasks/settings.

## UI reuse and approval rule

This is an explicit user constraint, applying throughout implementation:

- Inventory the approved components and their current usages before creating UI. Reuse the newer shared Shelf, Heading, MediaCard, MediaPage, DetailCard, Dialog, Button, RowFilter, SegmentedControl and notification patterns wherever applicable.
- Add domain data/state through the existing composition points. Do not create social-specific copies of shelves, cards, headers, menus, heroes, notification controls or settings layouts merely to add social behavior.
- If an existing component is insufficient, extend the closest approved design while matching its structure, spacing, typography, palette, materials, controls and desktop/mobile behavior. Preserve existing approved uses.
- A necessary new visual treatment or modified design variant must be clearly shown as **Non-approved** in the UI reference, beside the closest approved pattern when useful, so the user can inspect and decide. Do not silently promote a prototype or replace approved production design before its review.
- Keep provisional variants distinguishable from approved examples, and remove rejected or superseded versions after review rather than retaining duplicate implementations.
- The next-pass eye controls and richer avatar/status meanings remain deferred and require their specified design approval.

## Privacy and consistency rules

- Profile privacy is enforced on server reads and every derived surface: feed, avatars, presence, media-page friend information, reactions, statistics, comparisons and recommendations. Making a section/activity category private in settings must not expose the same facts through a different social widget or its counts. Future row controls must edit this same policy.
- Removing a friendship or tightening privacy immediately removes access to protected data, including historical feed reads and cached summaries. Pending requests do not establish friendship permissions.
- Keep existing owner-only game session details and notes private. Aggregate permitted progress/activity is separate from those details.
- Sharing changes do not remove tracking history or alter provider import/export settings. Existing Collection visibility and demand reporting remain separate controls, with demand-sharing opt-outs preserved.
- Availability is assessed for the visitor/recipient; a friend's accessible source does not grant access to somebody else. Social visibility does not grant playback permission.
- Use the shared UI library, work registry, concrete activity models and existing notification/delivery infrastructure. Reuse shelves/cards/headers/menus and lazy bounded loading. Do not add a second scheduler, authentication binding system, or speculative generic social framework.
- Define reactions, feed deduplication/grouping, opt-outs and notification responses once. Reuse those rules for supported media, with concrete activity semantics and existing experimental gates. Books/Comics record dated reading-state transitions and share permitted live reading presence; page turns do not create Activity events. Audiobooks still require their own concrete model.

## Confirmed decisions

The user accepted the preceding recommendations and clarified:

- Sharing defaults to Friends only, with Public and Private alternatives; social features remain opt-out within the chosen audience.
- First-pass privacy management is in settings. The eye control on individual profile rows belongs to the next pass.
- Historical import grouping starts above 20 newly imported activity events per batch. Count actual events, not metadata processed or history replayed on reconnect. Preserve the original history and dates, and avoid mass notifications.
- Watching-now supports actual playback and deliberate check-ins following Trakt behavior. Incoming and outgoing live Trakt events are explicitly included, with an independent task using active/inactive account polling intervals.
- First-pass poster/card heads indicate any permitted meaningful relationship to the media, without completion/status badges. Expanded meanings and design need manual approval in the second pass.
- One privacy policy applies across profiles and derived social surfaces. Existing private game session details remain private; social sharing does not silently enable provider exports.
- Notification responses act on durable underlying records; read/dismiss state is separate from accepting a friendship or acting on a recommendation.
- Friend statistics and taste scores must explain their basis and show insufficient-data states rather than inventing precision.
- Administrators choose private-site mode or public read-only surfaces. User privacy still defaults to friends and takes precedence over public-site access.
- Reactions start with a small emoji set and one reaction per person per target.
- Recommendations have Save for later and Dismiss responses, with no notes in this pass.
- UI reuse and closely matched design are mandatory; necessary new design variants are explicitly Non-approved until reviewed.

## Details to make concrete before implementation

The audience, reaction cardinality, check-in behavior, bidirectional Trakt scope and recommendation response choices are settled. Specify the initial emoji set, live active/inactive polling intervals, exact designated public routes, friend metrics/taste-score calculation and feed/friend-management placement in the implementation plan. Use existing UI and obtain review for any genuinely new design variant. These details do not authorize additional features from the roadmap.

## Roadmap

What is still to come stands in the one [roadmap](roadmap.md): recaps, lists made together, controls on each profile row and what the marks on a friend's picture mean. Movie nights with answers, chat and reactions in parties, guests in parties, clubs with their votes, comments and reviews are built.

These limits still hold:

- Recaps keep privacy and real event dates.
- Achievements need deliberate rules for repeats, unknown dates and imports.
- Public website browsing and playback permission stay separate policies.
- Following, user discovery and search, cross-instance friendships and friend-informed demand are not selected. Mentions, mute, block and ordinary direct messages are undecided.

## Implementation and review notes

The first pass is implemented without new production dependencies. The user has authorized pushing and merging the implementation; live Trakt acceptance remains deferred. The provisional three-head +X treatment is permitted for use but remains explicitly Non-approved in the UI reference. Heads overlap by 16px at a 32px diameter. Richer avatar meanings still require the second-pass design review.

Edit profile can import the owner's profile icon from a connected Jellyfin or Trakt account. It uses the existing crop/save flow and stores a local image in Coast; it does not continuously synchronize provider avatars. Provider requests remain authenticated and owner-only.

Jellyfin source formats use its WebP conversion path. GIF is a deliberate upstream conversion exception, so the relay also accepts GIF87a/GIF89a bytes. GIF upload and provider import keep the original animation with the existing 5 MB limit. GIFs are stored under the Coast data directory and served through profile visibility checks; social responses carry a local URL. Other images retain the existing square WebP crop. Replaced GIF files are removed after successful profile saves.

Provider behavior has fixture coverage. Live Trakt acceptance remains deferred and must be reported separately from fixtures.

## Follow-up sequencing — 2 October 2026

Real-account social validation and friend-avatar meanings remain deferred. Avatar design changes require the user's explicit approval. See [the app follow-up roadmap](roadmap.md) for the current priorities.


### Follow-up implementation — 2 October 2026

Historical snapshot: invitation provisioning, disposable item links and reading synchronization were implemented after this note. Use the current roadmap above for remaining work.

Private friend video/music sessions are now implemented behind the Parties permission and preference. Simple expiring single-use invitation codes and existing-account Jellyfin onboarding are implemented separately, with main-site access gated on the initial user activity import. See [synced experiences and onboarding](synced-experiences.md). Reusable public item links and Jellyfin account provisioning were subsequently implemented; native-player sharing acceptance, chat overlays and future-media synchronization remain roadmap work.


Taste comparison pages calculate exact visible totals and overlap counts in PostgreSQL, then hydrate only the requested 60-work overlap page. Feature-based taste signals use a deterministic sample of at most 300 visible works per person, prioritising ratings, saved interests and consumption; they are sampled signals, not a full-library census. Private evidence is filtered before sampling, counting or paging. Music progress comes from music_progress, independent of generic saved relationships.

The comparison page currently groups movies, TV, music and games. Reading evidence is excluded from its page counts until that view supports reading groups; the separate personal taste task still supports all six media.
