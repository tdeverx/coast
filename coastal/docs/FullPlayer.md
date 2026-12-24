# FullPlayer

<!-- options: written by `bun run docs`, from the piece itself -->

What is playing, on the whole screen. The picture comes out of the small player and goes back into it, and plays on all the while. Everything you can do stands along the foot, on a blur and a dark that come up out of the edge, as the side has. Over a film they leave after a while. A song has nothing to hide, so there they stay, with the cover over them.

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
| `volume` | `number` | `$bindable()` | From 0 to 100. Without it there is no volume, like on a phone, which has its own buttons for that. |
| `muted` | `boolean` | `$bindable(false)` |  |
| `tools` | `Snippet` |  | `Button`s with a `menu`, for what a film can be set to: subtitles, sound, quality. |
| `more` | `{ label: string; content: Snippet }` |  | What comes up under the controls, like the episodes or the songs to come: a `Section` of `Card`s. |
| `pages` | `ComponentProps<typeof Controls>['pages']` |  | Puts the controls in one pill of glass, small until someone goes to it, in place of the foot of the screen. What `tools` and `more` do stands in it: each of these gets a button, and opens in the same glass. |
| `under` | `number` | `0` | How high what is said above the controls is, in px, like a `Caption`. The blur reaches under it, and the subtitles make way. |
| `covered` | `boolean` | `false` | Something else has the screen for a moment, like the side. It plays on, and its controls and keys wait. |
| `quiet` | `boolean` | `false` | Someone is busy with something else over it, like writing to friends. The controls stay away whatever the pointer does, and come back when it is asked for again. Its keys still work. |
| `controls` | `boolean` | `$bindable(false)` | Whether the controls are there, for what comes and goes along with them, like the pill. |
| `stands` | `number` | `$bindable(0)` | How high the controls are, in px, or 0 while they are away. For what stands above them, like a `Caption`. |
| `corners` | `number` | `$bindable(0)` | The same for the corners, for a `Chat`. A pill in the middle leaves them free where the screen is wide enough. |

<!-- /options -->



## Use

In the stage layer, while something has the whole screen, next to a `Player` in the pill layer whose picture it takes over. Pressing that picture opens it (`onfull`).

```svelte
{#snippet stage()}<FullPlayer {playing} {open} onclose={() => (open = false)} ongone={() => (there = false)} onplay={play} onstop={stop} onseek={go} bind:controls bind:stands />{/snippet}
{#snippet pill()}<Player {playing} onfull={() => (open = there = true)} onplay={play} onstop={stop} onseek={go}>…</Player>{/snippet}
<Frame stage={there ? stage : undefined} {pill} />
```

- Hand the snippet to `Frame` from the moment it opens until `ongone`, or the picture has nothing to go back with.
- It is one picture: it sets off where the small player has it and lands where that will have it, whether that is pinned open or not. Meanwhile the frame of the small one is a window on it, so there are never two to see. It goes back into the pill meanwhile (`layout/flight.svelte.ts`). Without a `Player` it is simply there.
- The page is out of reach and under black. A finger can pull the picture down: it follows, gets smaller and lets the page through. Let go past a third, or with a flick, it goes back to the small player.
- A `film` is as large as fits. A double press, or `Z`, fills the screen with it. A `song` fills the screen with its cover, out of focus, and shows it whole in the middle.
- The controls leave after five seconds without a hand, together with the pointer. They stay for a song, while it is paused, while a menu or `more` is open, while someone is on the line and while the keyboard is on them. Any move, key or tap brings them back, and a tap sends them away.
- With `pages` they are a pill of glass instead, see [Controls](Controls.md): small until someone goes to it, and the picture stays as it is behind it. `corners` then says how high a `Chat` has to stand, which is not at all where there is room beside the pill.
- They stand on the blur and the dark of an `Edge`, with no box round them. Play is the one large button, in clear glass. The rest has no glass.
- Pointing at the line says the time and the chapter there, and the name makes way for it.
- Keys: Space or K plays and pauses, the arrows go 10 seconds back and 30 on, M mutes, C fills, F takes the whole display, Escape goes back. Escape first closes what is open in it.
- `tools` are bare `Button`s with `material="none"` and a `menu`. `more` is a `Section` of `Card`s that comes up under the controls.
- With `host`, whatever changes it for everyone is off, and its line says who has the controls. Volume, subtitles and going back still work.
- Take the pill along: `shown={controls}`. What there is to say meanwhile goes in a `Caption` with `above={stands}`, whose own height goes back as `under`, like the next episode, a note with `left`.
- `covered` while the side is open: the controls leave and their keys wait.
- `quiet` while someone writes in a `Chat` over it: the controls stay away whatever the pointer does, and the keys still work. The press that ends it only does that, and the next move brings them back.
- The full screen button is only there where the browser allows it.
