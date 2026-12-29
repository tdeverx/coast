# Rating

<!-- options: written by `bun run docs`, from the piece itself -->

Stars, by halves. Press the same again to take it back. Stands in a `Cell`, which names it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `value` | `number` | `$bindable(0)` | 0 is not rated. |
| `of` | `number` | `5` | How many stars there are. |
| `label` | `string` |  | For a screen reader, when it does not stand in a `Cell`. |
| `disabled` | `boolean` | `false` |  |
| `name` | `string` |  | Sends it along with a form under this name. |
| `onchange` | `(value: number) => unknown` |  | Return false if it was not kept, or something is asked first. Then the stars are what they were. |

<!-- /options -->

# Rating

## Use

```svelte
<Cell icon="star" label="Your rating"><Rating bind:value={mine} onchange={rate} /></Cell>
```

Half stars. Pressing the same again takes it back. The arrow keys go by halves, a digit sets that many, Delete clears.

In a `Cell` with `only` the stars run over the whole line, each with the same share of it, and the whole share can be pressed.

The stars someone gave are gold (`--warning`), and the rest step back. Pointing at them tries a rating on in plain ink, and pointing at the one that is set shows it in red, because a press takes it back.
