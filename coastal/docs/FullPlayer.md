# FullPlayer

<!-- options: written by `bun run docs`, from the piece itself -->

What is playing, on the whole screen. The picture comes out of the small player and goes back into it, and plays on all the while. Everything you can do stands in the pill of a `Chat`, which gets the same `hands`. Over a film that leaves after a while. Near its end `next` can take the screen, as a `Hero`: what plays goes on in the small player. A song has nothing to hide, so there it stays, with the cover over a blur and a dark that come up out of the edge, as the side has.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `playing` | `Playing` | required | What is playing. |
| `open` | `boolean` | required | Whether it has the whole screen. While it goes back into the small player it is still drawn, until `ongone`. |
| `onclose` | `() => void` | required | Someone wants back to the page: the button, Escape, or a finger that pulls the picture down. It plays on. |
| `ongone` | `() => void` |  | The picture is back in the small player. The moment to take it off the stage. |
| `onplay` | `() => void` | required | Plays or pauses. |
| `onstop` | `() => void` | required |  |
| `onseek` | `(seconds: number) => void` | required | Go there, in seconds. |
| `onback` | `() => void` |  | Back to the song before. |
| `onskip` | `() => void` |  | On to the next song. |
| `host` | `string` |  | Who has the controls, when that is someone else, like in a party. Then it can be looked at and not be touched. |
| `words` | `string` |  | What is being said right now, for subtitles that are not in the picture. |
| `lines` | `Line[]` |  | For what is only heard: all of its words and when each comes, beside its cover. They go along by themselves, and a press on one goes there. A concept. |
| `record` | `{ name: string; art: string; tracks: { name: string; length: number }[]; on: number; onpick: (track: number) => void }` |  | The record a song is on, in place of its cover: it turns while it plays, and a press on a ring plays that song. Its words stand beside it, and a song without any leaves the record in the middle. A concept. |
| `corner` | `Snippet` |  | Beside the way back: `Button`s of clear glass, like to read on from here. A concept. |
| `look` | `Partial<Wording>` |  | What those look like, as someone set it. See `Words`. |
| `volume` | `number` | `$bindable()` | From 0 to 100, for `M`, which mutes. Without it there is no volume, like on a phone, which has its own buttons for that. |
| `muted` | `boolean` | `$bindable(false)` |  |
| `hands` | `Hands` | required | Its controls stand in the pill of a `Chat`. Hand the same ones to that, in its `player`. |
| `under` | `number` | `0` | How high what is said above the controls is, in px, like a `Caption`. The blur reaches under it, and the subtitles make way. |
| `covered` | `boolean` | `false` | Something else has the screen for a moment, like the side. It plays on, and its controls and keys wait. |
| `quiet` | `boolean` | `false` | Someone is busy with something else over it, like writing to friends. The controls stay away whatever the pointer does, and come back when it is asked for again. Its keys still work. |
| `fresh` | `boolean` | `false` | It was just started, or is being stopped: it comes into focus where it stands, and goes out of it there. Without it, it grows out of the small player and goes back into it. |
| `reel` | `HTMLVideoElement` |  | The film itself, from a `Reel`. It then moves here, over its still, and says what shape it has. |
| `next` | `Featured` |  | What comes after it, once it is time for that. It takes the screen, and what plays goes on in the small player. Its `note` says when it starts. Keep it until the next one plays. |
| `onnext` | `() => void` |  | On to the next one now. |
| `onstay` | `() => void` |  | Someone wants what plays back on the whole screen: Escape. Leave out `next` from then on, and do that too when the picture in the small player is pressed. |
| `controls` | `boolean` | `$bindable(false)` | Whether the controls are there, for what comes and goes along with them, like the pill. |
| `stands` | `number` | `$bindable(0)` | How high the controls are, in px, or 0 while they are away. Out by itself, for the way past an intro, the pill counts too. For what stands above them, like a `Caption`. |

<!-- /options -->



## Use

In the stage layer, while something has the whole screen, next to a `Player` in the pill layer whose picture it takes over, and a `Chat` in the player layer that holds its controls. Pressing that picture opens it (`onfull`).

```svelte
<script lang="ts">
  const hands = new Hands(), held = $derived({ hands, playing, onplay: play, onstop: stop, onseek: go });
</script>
{#snippet stage()}<FullPlayer {playing} {open} {hands} onclose={() => (open = false)} ongone={() => (there = false)} onplay={play} onstop={stop} onseek={go} bind:controls bind:stands />{/snippet}
{#snippet pill()}<Player {playing} onfull={() => (open = there = true)} onplay={play} onstop={stop} onseek={go}>…</Player>{/snippet}
{#snippet player()}<Chat lines={[]} alone player={open ? held : undefined} shown={controls} … />{/snippet}
<Frame stage={there ? stage : undefined} {pill} {player} />
```

- With `fresh` it was just started or is being stopped: it comes into focus where it stands and goes out of it there. Without it, it grows out of the small player and goes back into it.
- Hand the snippet to `Frame` from the moment it opens until `ongone`, or the picture has nothing to go back with.
- It is one picture: it sets off where the small player has it and lands where that will have it, whether that is pinned open or not. Meanwhile the frame of the small one is a window on it, so there are never two to see. It goes back into the pill meanwhile (`layout/flight.svelte.ts`). Without a `Player` it is simply there.
- The page is out of reach and under black. A finger can pull the picture down: it follows, gets smaller and lets the page through. Let go past a third, or with a flick, it goes back to the small player.
- A `film` is as large as fits. A double press, or `Z`, fills the screen with it. A `song` fills the screen with its cover, out of focus, and shows it whole in the middle.
- The controls leave after five seconds without a hand, together with the pointer. They stay for a song, while it is paused, while a menu or one of the pill's pages is open, while someone is on the line and while the keyboard is on them. Any move, key or tap brings them back, and a tap sends them away.
- It draws none of them itself: they stand in the pill of a `Chat`, see [Controls](Controls.md), and the picture stays as it is behind it. `Hands` goes between the two. What a film can be set to and what comes next are `pages` of that pill.
- While that `Chat` stands where the subtitles do, in the middle or on a phone, those come up at the top.
- With `next` the one that comes after it has the whole screen, as a [Hero](Hero.md) with Play now (`onnext`) and its `note`, like when it starts. What plays goes back into the small [Player](Player.md) and plays on there, so keep a pill in that meanwhile. Escape is `onstay`, and a press on the picture in the small player is the same to you: leave out `next` then and the picture grows back. Meanwhile there are no controls here, no subtitles and nothing to pull down.
- Keep `next` until that one is `playing`. The picture then grows out of the small player over it.
- `size` is how large those are: the sizes of a `title`, a `long` text and a `hero`, so no size of their own.
- Under a song stand the blur and the dark of an `Edge`. A film has neither.
- Keys: Space or K plays and pauses, the arrows go 10 seconds back and 30 on, M mutes, Z fills, F takes the whole display, Escape goes back. Escape first closes what is open in it.
- With `host`, whatever changes it for everyone is off, and its line says who has the controls. Volume, subtitles and going back still work.
- Take the pills along: `shown={controls}`. What there is to say meanwhile goes in a `Caption` with `above={stands}`, whose own height goes back as `under`, like the next episode before its credits, a note with `left`. With `waits={hands.shows}` it makes way while someone is on the line. Keep its height in `under` meanwhile, or the subtitles come up in its place.
- `covered` while the side is open: the controls leave and their keys wait.
- `quiet` while someone writes in a `Chat` over it: the controls stay away whatever the pointer does, and the keys still work. The press that ends it only does that, and the next move brings them back.
- `F` only works where the browser allows the whole display.

A concept, not approved: `lines` are the words of a song, or of a book that is read out. They stand beside the cover as a [Verse](Verse.md), over them on a phone, and a press on one goes there. With `as` in what plays, the cover is a [Cover](Cover.md). `corner` is one more button at the top, like going on to read.

A concept, not approved: `record` puts the whole [Vinyl](Vinyl.md) in place of the cover. The words of the song stand beside it, or under it on a phone. A song without `lines` leaves the record in the middle.
