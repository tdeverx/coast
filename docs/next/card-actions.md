# Card actions in the new interface

Every action the classic card menu has, and where it is in the new one. "Role" is who is offered it; nobody is offered what Coast would refuse. Each one goes to the endpoint the classic menu uses.

Kinds: **screen** = film, series, season, episode, collection. **game**, **reading** = book, comic. **music** = album, track, artist. A **volume** only has View issues, View history, Select multiple and the admin taste score, as in classic.

## Films, series, seasons, episodes, collections

| Classic action | Who | New menu | |
|---|---|---|---|
| Play, Play from beginning | playback on, in the library | Play / Resume, with From where you were and From the beginning | ✓ menu is there; playing itself comes with the player (step 7) and says so until then |
| Version | same, more than one edition | Play > Version | ✓ |
| Subtitles: choose, search, download | playback on; searching not for library-only accounts | Play > Subtitles, Find more, Advanced search | ✓ |
| Stream pending, Not available to play, Playback unavailable | everyone | the same lines, not pressable | ✓ |
| Check in, to an episode of a series or season; Finish; Cancel | presence on | Check in | ✓ |
| Rate, clear rating | signed in | the stars in the menu and behind the rating badge | ✓ |
| Mark watched: Now, On release or air date, Choose date, Include specials | signed in | Mark as watched | ✓ a whole series, season or collection asks first, as in classic |
| Review tracking change | signed in | a question before it is sent again | ✓ |
| Start rewatch (now, date), End rewatch | signed in, once watched | Start rewatch / Rewatch | ✓ |
| Reaction | social on | Reaction | ✓ |
| Request standard, Request 4K, seasons, server, quota | requests on | Request, and the Request button on a card that is not in the library | ✓ |
| Manage requests: Approve, Decline, Cancel | own requests; all of them for who answers requests | Request > Manage requests | ✓ |
| Request options unavailable, Nothing to request | requests on | the same lines | ✓ |
| Select multiple | signed in | Manage > Select multiple | ✓ |
| Tracking: Pause, Resume | signed in, a series you started | Manage > Tracking | ✓ |
| Add to Next, Hide from Progress, Show in Progress | signed in | Manage > Tracking | ✓ |
| View history | signed in | Manage > History | ✓ |
| Mark unwatched | signed in | Manage > History > Mark as not watched | ✓ |
| Reset playback position | signed in | Manage > History > Forget your place | ✓ |
| Remove from history | signed in | Manage > History > Remove from history | ✓ one entry at a time; classic's picking several entries at once is not built |
| Lists: add, remove, new list, playlists | signed in | Manage > Lists | ✓ |
| Move earlier, Move later, Remove entry | on a card in a list you ordered | first in the menu, Title actions one step in | ✓ built; no page in v0.1 shows such a list yet |
| Watchlist, Collected, Favourite | signed in | Keep row: Keep for later, Add to collection, Like | ✓ |
| Profile background | signed in | Keep row | ✓ |
| Website link, VRChat link | sharing on, a film or episode in the library | Share > Create a link | ✓ H.265 only where the server allows it |
| Recommend | social on | Share > Recommend to a friend | ✓ |
| Plan to watch, as a party | planning on; party with parties on | Share > Plan to watch | ✓ |
| Feature on For You | admin | Admin | ✓ |
| Refresh metadata | admin | Admin | ✓ |
| Edit metadata | admin | Admin | ✓ |
| Calculate taste score | admin, personalisation on | Admin | ✓ |
| Taste match and how it adds up | where card taste scores are on | behind the match badge | ✓ |
| Learn more | everyone | pressing the card | left out of the menu: the card itself opens the page |
| Personal presentation editor | signed in | | left out: not a card action in classic's menu, it is on the title's page |

## Games, books, comics, music

| Classic action | Kinds | New menu | |
|---|---|---|---|
| Play, Shuffle, Play track | music, playback on | Play, Shuffle | ✓ menu is there; playing comes with the player (step 7) |
| Read, Read from beginning | reading, reader on, in the library | Read / Read on | ✓ opens with the reader (step 7) |
| Prepare music actions | music Coast does not know yet | Look it up | ✓ |
| Check in; for an artist, to a track; Finish; Cancel | all, presence on | Check in | ✓ |
| Rate, clear | all | stars | ✓ |
| Mark as played: Now, On release date, Choose date | game | Mark as played | ✓ |
| Mark as read: Now, Choose date | reading | Mark as read | ✓ |
| Log listen / Log album: Now, Choose date; for an artist, a track | music | Log listen / Log album | ✓ |
| Start replay, Stop replay | game | Start replay / Replay | ✓ offered whenever Coast accepts it, as in classic |
| Start reread, End reread | reading, once finished | Start reread / Reread | ✓ |
| Reaction | all, social on | Reaction | ✓ |
| Playthrough: start, This is a replay, choose another, earlier ones | game | Manage > Tracking > Playthrough | ✓ |
| Update progress (percentage, status) | game | Manage > Tracking > Update progress | ✓ |
| Log a play session | game, planned or playing | Manage > Tracking > Playthrough | ✓ |
| Pause, Resume playthrough; Hide, Show in Progress | game | Manage > Tracking | ✓ |
| Version, Platform | game | Manage | ✓ versions only the games service knows stay on the game's page, as in classic |
| Update progress (state, page, total pages) | reading | Manage > Tracking > Update progress | ✓ |
| Pause, Resume tracking; Hide, Show in Progress | reading | Manage > Tracking | ✓ |
| Add to queue, Remove from queue | game, music | Manage > Tracking | ✓ |
| View history, remove an entry | reading, music | Manage > History > View history | ✓ |
| View play sessions, remove one | game | Manage > History > View play sessions | ✓ |
| History page | game | Manage > History > View history | ✓ |
| Mark unread | reading | Manage > History | ✓ |
| Reset reading position, Reset playback position | reading, track | Manage > History > Forget your place | ✓ |
| Lists, new list, playlists | all | Manage > Lists | ✓ |
| Select multiple | all Coast knows | Manage > Select multiple | ✓ |
| Watchlist, Collected, Favourite, Profile background | all | Keep row | ✓ |
| Create disposable link | track, book, comic; sharing on | Share > Create a link | ✓ |
| Recommend | all, social on | Share | ✓ |
| Plan, as a party for a track | planning on | Share | ✓ |
| Refresh metadata | game, admin | Admin | ✓ from the first games service set up; choosing another stays on the game's page |
| Edit metadata, Calculate taste score | admin | Admin | ✓ |

## Several at once

| Classic action | New | |
|---|---|---|
| Add to / remove from Watchlist, Collection, Favourites | the bar at the foot > Actions | ✓ at most 60, one after the other, what failed stays selected |
| Mark watched, Reset playback positions | same, when everything selected is watched on a screen | ✓ asks first |

## The hero

Keep for later and Like as buttons, and More opens the same menu as the title's card, with rating and requesting in it.
