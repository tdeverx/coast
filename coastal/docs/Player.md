# Player

<!-- options: written by `bun run docs`, from the piece itself -->

The small player. It opens out from behind the pill, which then stands in its corner and goes on as always. Its own corner never moves. At rest it hugs the button you need. Pointed at, or tapped, it opens, and the rest comes out of that button.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `playing` | `Playing` |  | What is playing. Without it there is only the pill. |
| `shown` | `boolean` | `true` | Lets it go back into the pill, like when the side shows what is playing itself. It plays on. |
| `open` | `boolean` | `$bindable(false)` | Opened out. It does so by itself, under a pointer, a finger or the keyboard. |
| `pinned` | `boolean` | `$bindable(false)` | Keeps it opened out until it is let go again. |
| `width` | `number` | `$bindable(0)` | How wide it is with the pill in it when nobody is at it, in px, to pass on to the `Bar` as `leave`. |
| `over` | `boolean` | `$bindable(false)` | On a small screen, opened out it takes the whole width: let what else is up there step aside. |
| `onplay` | `() => void` | required | Plays or pauses. |
| `onskip` | `() => void` |  | On to the next one. Only for a song. |
| `onstop` | `() => void` | required |  |
| `onseek` | `(seconds: number) => void` | required | Go there, in seconds. |
| `children` | `Snippet` | required | The `Pill`. |

<!-- /options -->

## Use

Once, in the pill layer, round the `Pill`. It is always there, also when nothing plays: then there is only the pill.

```svelte
<Player {playing} shown={!hub} bind:width onplay={play} onskip={next} onstop={stop} onseek={go}>
  <Pill label="Your hub" pressed={hub} onclick={toggle}>…</Pill>
</Player>
```

- `playing` is one `Playing` (`elements/playing.ts`): a `film` or a `song`. The app plays, this only shows it.
- At rest it hugs play or pause, and the next song for a song. When it opens, stop and pin come out of play, and the name, the time and the line come up.
- Pinned, it stays opened out, also while the hub was open in between, until the pin is let go. The app can keep `pinned` for next time.
- It opens under a pointer, also one on the pill, for the keyboard, and when play is tapped, which also plays or pauses. Not pinned, it closes when the pointer has been away for a moment, on a press outside, and on Escape.
- The player stands in line with everything at the edge of the screen, and its top right corner stays there however it grows. The pill moves in by `--space-nest` to stand in it.
- Play or pause and the next song stand beside the pill, at rest and opened out. When it is open and the pill says something, stop and pin flow back in and the two wait at the foot.
- It answers the hand as one piece of glass: it lifts, takes the tint, gives when it is pressed and stretches when it is pulled, and the picture, the buttons and the pill go along (`materials/whole.svelte.ts`). A button or the pill in it still answers for itself, the way it does anywhere else.
- It lifts by the same few px at rest as opened out, so the lift does not change while it opens under the pointer.
- Its top right corner stays where it is. Opening and closing bounce at the other sides, and nothing in it is knocked about.
- The picture always fills the frame and grows with it. Never make it larger than the frame and cut it off: the glass on top can lose it when the frame changes size.
- The pill stays itself. Pointing at it opens the player as well, and while it says something at rest the controls step aside.
- What comes next waits as a drop: past the player at rest, on its picture when it is open.
- `shown={false}` folds it back into the pill, for when the side shows what is playing.
- The pill tells how much room it takes through `layout/corner.ts`, so nothing has to be passed from one to the other.
