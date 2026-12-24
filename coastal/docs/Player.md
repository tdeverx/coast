# Player

<!-- options: written by `bun run docs`, from the piece itself -->

The small player. It opens out from behind the pill and wraps round it. The pill never moves, and goes on as always. At rest it is a window on the picture and the button you need. Pointed at, or tapped, it opens and says the rest.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `playing` | `Playing` |  | What is playing. Without it there is only the pill. |
| `shown` | `boolean` | `true` | Lets it go back into the pill, like when the side shows what is playing itself. It plays on. |
| `open` | `boolean` | `$bindable(false)` | Opened out. It does so by itself, under a pointer, a finger or the keyboard. |
| `width` | `number` | `$bindable(0)` | How wide it is at rest with the pill in it, in px, to pass on to the `Bar` as `leave`. |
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
- At rest it shows the picture and play or pause, and the next song for a song. The name, the time, the line and stop come when it opens.
- It opens under a pointer, when its picture is tapped, and for the keyboard. It closes when the pointer has been away for a moment, on a press outside, and on Escape.
- The pill stays where it stands without a player, in line with the search. The player goes past it by `--space-nest`, towards the edge of the screen too.
- Play or pause and the next song stand beside the pill, at rest and opened out. When it is open and the pill says something, they wait at the foot.
- The pill stays itself. Pointing at it does not open the player, and while it says something at rest the controls step aside.
- What comes next waits as a drop: past the player at rest, on its picture when it is open.
- `shown={false}` folds it back into the pill, for when the side shows what is playing.
- The pill tells how much room it takes through `layout/corner.ts`, so nothing has to be passed from one to the other.
