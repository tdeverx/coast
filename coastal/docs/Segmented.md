# Segmented

<!-- options: written by `bun run docs`, from the piece itself -->

One of a few, side by side, on one piece of glass. Hold the chosen one and clear glass comes up, slides along and colours what it passes over.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `options` | `{ value: string; label: string; icon?: IconName; disabled?: boolean }[]` | required |  |
| `value` | `string` | required |  |

<!-- /options -->

## Use

```svelte
<Segmented label="Your status" options={statuses} bind:value={status} />
```

Two to five short words, an icon beside them if it helps. More than that is a list. It is as wide as what it stands in, and every choice is just as wide.

It is one piece of glass. Under a pointer it lifts, and the choice pointed at takes a step of tint. Held, clear glass comes up over the choice, slides along with the hand and gives what it passes over its whole ink, in `--highlight`. Pulled past the end, it takes the glass below along. Let go, it settles on the nearest. A press on another one sends it there. Arrow keys, Home and End move it too.

That movement is the second of the two physics, jelly, in `materials/jelly.svelte.ts`. Whatever else gets clear glass that travels, like a switch or a row of tabs, uses it from there.
