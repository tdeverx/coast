# Player

<!-- options: written by `bun run docs`, from the piece itself -->

The small player. It opens out from behind the pill, which then stands in its corner and goes on as always. Its own corner never moves. Pinned, as it starts, it stays opened out. Let go, it is only a frame round the pill until someone points at it or taps it. Opened out it can be dragged away from the pill, to either side of the screen, and stays there by itself until it is dropped near the pill again.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `playing` | `Playing` |  | What is playing. Without it there is only the pill. |
| `shown` | `boolean` | `true` | Lets it go back into the pill, like when the side shows what is playing itself. It plays on. |
| `aside` | `boolean` |  | The side is open: it moves over to the left of it, opened out and without the pill, which is over there. Without room for both it goes back into the pill. |
| `open` | `boolean` | `$bindable(false)` | Opened out. It does so by itself, under a pointer, a finger or the keyboard. |
| `pinned` | `boolean` | `$bindable(true)` | Keeps it opened out until it is let go. On a small screen it would cover what else is up there, so there it only stays with `lasting`. |
| `lasting` | `boolean` | `false` | On a small screen too it stays opened out while it is pinned, for as long as this is on, like during the credits. |
| `above` | `number` | `0` | Dragged away, it leaves this much free at the foot of the screen, in px, like what the bar of a page takes. |
| `width` | `number` | `$bindable(0)` | How wide it is with the pill in it when nobody is at it, in px, to pass on to the `Dock` along the top as `leave`. |
| `over` | `boolean` | `$bindable(false)` | On a small screen, opened out it takes the whole width: let what else is up there step aside. |
| `host` | `string` |  | Someone else has the controls, by name: there is nothing to play, pause or go along the line with, so those are not there. |
| `onplay` | `() => void` | required | Plays or pauses. |
| `onskip` | `() => void` |  | On to the next one. Only for a song. |
| `onstop` | `() => void` | required |  |
| `onseek` | `(seconds: number) => void` | required | Go there, in seconds. |
| `onfull` | `() => void` |  | Pressing its picture asks for the whole screen, for a `FullPlayer`. Opened out only, as the first tap opens it. |
| `onmute` | `() => void` |  | Its sound off and on again, for its key. |
| `onaloft` | `() => void` |  | Into a window of its own and back, see `Aloft`. With it a film has a button for that, before the one to stop, and its key. Leave it out where the browser can't. |
| `aloft` | `boolean` | `false` | It is in that window now, so its button is on. |
| `keys` | `boolean` | `false` | What plays listens to the keyboard wherever that is on the page, with the keys of a `FullPlayer`. Leave it off while something else needs them. |
| `reel` | `HTMLVideoElement` |  | The film itself, from a `Reel`. It then moves in the frame, over its still. |
| `children` | `Snippet` | required | The `Pill`. |

<!-- /options -->

## Use

Once, in the pill layer, round the `Pill`. It is always there, also when nothing plays: then there is only the pill.

```svelte
<Player {playing} shown aside={hub} bind:width onplay={play} onskip={next} onstop={stop} onseek={go}>
  <Pill label="Your hub" pressed={hub} onclick={toggle}>…</Pill>
</Player>
```

- `playing` is one `Playing` (`elements/playing.ts`): a `film`, a `song` or a `book`. The app plays, this only shows it.
- A book that was put away stands here too, as in a party. It has no play button, its line counts pages, and a press on its picture goes back into it.
- Pinned is how it starts: it stays opened out, also when the hub was open in between, until the pin is let go. The app can keep `pinned` for next time.
- A film is as high as its picture. What is heard or read has nothing to watch, so that is only as high as its two rows and the line between them.
- When something else plays, its name, picture and buttons come into focus in place, and from a film to a song or a book the frame goes to its new height.
- Let go, it closes to a frame of the picture round the pill. It opens again under a pointer, also one on the pill, and for the keyboard, and closes when the pointer has been away for a moment, on a press outside, and on Escape.
- On a small screen it would cover the bar, so there it starts closed and has no pin, unless it is `lasting`. Then it stays opened out as anywhere else, until it is let go with the pin. The first tap opens it, also one on the pill, and the next tap on the pill does what the pill does.
- The player stands in line with everything at the edge of the screen, and its top right corner stays there however it grows. The pill moves in by `--space-nest` to stand in it.
- Every corner has one thing: the pin top left, the pill top right, play or pause bottom left, with the next song beside it, or what `one` says it is, and stop bottom right. A film the browser can put in a window of its own (`onaloft`) has the button for that beside stop, on while it is there (`aloft`). The name stands between them, under the line, with what is said about it below, and what is left of it at the end of that, in the same words as in the bar ([Controls](Controls.md)). Stop is red here as it is there. Without a button before it the name begins where the line does. While the pill says something, the pin makes way.
- It answers the hand as one piece of glass: it lifts, takes the tint, gives when it is pressed and stretches when it is pulled, and the picture, the buttons and the pill go along (`materials/whole.svelte.ts`). A button or the pill in it still answers for itself, the way it does anywhere else.
- It lifts by the same few px at rest as opened out, so the lift does not change while it opens under the pointer.
- Its top right corner stays where it is while it opens and closes. Opening and closing bounce at the other sides. The pill bounces along, by the same rule as all glass ([Group](Group.md)): carried on when the player opens, hit when it closes, both slanting, the way the middle of the player goes (`share` with `carries`).
- When the pill grows or shrinks for something it says, or more splits off below it, the player is knocked along the same way. It gives as its own size does, so a large player gives less than a small one.
- A film is always cropped to fill the frame, whatever its shape, and grows with it. There are never bars, and no choice about it here. Never make it larger than the frame and cut it off: the glass on top can lose it when the frame changes size.
- The pill stays itself. Pointing at it opens the player as well.
- What comes next waits as a drop: past the player at rest, on its picture when it is open.
- `aside`: while a side is open it stands beside that instead, on its left, opened out and without the pill and the pin, and goes back when the side closes. On a small screen there is no room beside a side, so there it leaves, and the side shows what is playing.
- Pulled further than `moves.turns` it comes off the pill and goes along with the hand (`layout/afloat.svelte.ts`). A shorter pull only stretches it, and is no press either. Let go, it goes on at the speed it had and lands at the nearest side of the screen, as high as it was let go, on `push`. It keeps clear of the row at the top, of the side or its rail, and of what stands at the foot, which `above` says the height of.
- By itself it is the same player, opened out and with its own corner free: without the pill, and with the way back where the pin was. It stays where it was put for whatever plays next, and through the whole screen and back.
- Let go near its place it flows back round the pill, which is hit by it as by any glass that joins (`rebound`). The button does the same, and so do the arrow keys on its picture: left and down take it off, and up from the top on the right puts it back.
- A finger drags it too, so on a phone it can stand anywhere between the bar and the foot. There it opens with a tap first.
- `shown={false}` folds it back into the pill, for when the side shows what is playing. Where the pill goes over to the side, what is left of the frame goes along. Back in the pill its glass is not drawn at all, until it sets off again.
- The pill tells how much room it takes through `layout/corner.ts`, so nothing has to be passed from one to the other.
- With `keys` it listens wherever the keyboard is on the page, with the keys of a [FullPlayer](FullPlayer.md): Space or K plays and pauses, the arrows go 10 seconds back and 30 on, M mutes (`onmute`), F asks for the whole screen (`onfull`), P for a window of its own (`onaloft`). A field, a menu and a dialog come first, Space on a button presses that, and what goes along with the arrows itself, like a row, a line or this player's own picture, keeps them (`data-arrows` says so). Space plays and pauses before it scrolls the page, which it does only when nothing plays. A book has none of them, and with `host` only M, F and P are left.
- While the film is in a window of its own leave out `reel`, so its still stands here, and say so in its `line`.
- `onfull`: pressing the opened picture asks for the whole screen. The picture then goes over to a `FullPlayer`, the frame goes back into the pill, and both come back when that closes.
- `loading` is for while it starts: light passes through its name and the button is busy. `wrong` says why it does not play, in place of its line, and the button then tries again. It opens out by itself to say so, on a phone too. With a `sky` that takes the place of the picture.
- With `live` on what plays there is no line to go along, and its end says when it is over.
