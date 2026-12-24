# Side

<!-- options: written by `bun run docs`, from the piece itself -->

The right side of the screen. No box of its own: it stands on the blur layer. The strip along the top matches the bar's, its content scrolls under that, and the foot leaves room for the player.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `label` | `string` | required |  |
| `slot` | `HTMLElement` | `$bindable()` | Exactly over the bar's right side, and never fades, so what travels here does not seem to move. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Goes in the hub layer, with `<Edge at="right" shade />` in the blur layer behind it. Open and close both together.

```svelte
<Side label="Your hub" open={hub} bind:slot={inHub}>…</Side>
```

`slot` is where a `Traveller` stands while the side is open.
