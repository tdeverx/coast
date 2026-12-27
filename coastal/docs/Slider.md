# Slider

<!-- options: written by `bun run docs`, from the piece itself -->

How much of something. Hold it and clear glass comes up over the thumb. Pulled past an end, the line stretches along. Stands in a `Cell`, which names it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `value` | `number` | `$bindable(0)` |  |
| `min` | `number` | `0` |  |
| `max` | `number` | `100` |  |
| `step` | `number` | `1` |  |
| `marks` | `boolean` | `false` | A dot at every step, when there are only a few. |
| `says` | `(value: number) => string` |  | How a screen reader says it, like `(v) => `${v} minutes``. Show it in the `value` of the `Cell` too. |
| `label` | `string` |  | For a screen reader, when it does not stand in a `Cell`. |
| `disabled` | `boolean` | `false` |  |
| `name` | `string` |  | Sends it along with a form under this name. |
| `onchange` | `(value: number) => void` |  | While it moves. |
| `ondone` | `(value: number) => void` |  | Once it is let go. |

<!-- /options -->

# Slider

## Use

```svelte
<Cell icon="volume" label="Volume" value={`${volume}%`}><Slider bind:value={volume} says={(v) => `${v} percent`} ondone={save} /></Cell>
```

The cell names it and shows the value. `onchange` hears every step, `ondone` only where it is let go, so save there. The arrow keys go one step, Page Up and Page Down ten, Home and End to the ends. In a menu up and down leave it for the next line.
