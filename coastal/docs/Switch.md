# Switch

<!-- options: written by `bun run docs`, from the piece itself -->

On or off, at once. Hold it and clear glass comes up over the thumb and slides along with the hand. Stands in a `Cell`, which names it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `on` | `boolean` | `$bindable(false)` |  |
| `label` | `string` |  | For a screen reader, when it does not stand in a `Cell`. |
| `disabled` | `boolean` | `false` |  |
| `name` | `string` |  | Sends `value` along with a form under this name while it is on. |
| `value` | `string` | `'on'` |  |
| `onchange` | `(on: boolean) => void` |  |  |

<!-- /options -->

# Switch

## Use

```svelte
<Cell icon="autoplay" label="Play the next one"><Switch bind:on={next} /></Cell>
```

For something that is on or off and changes at once. The cell names it, and a press anywhere on the line switches it. Drag it, press it, or use the space bar. On is `--success`.

Several that belong together in a menu can also be cells with `pressed` and `keeps`.
