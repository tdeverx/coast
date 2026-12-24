# Edge

<!-- options: written by `bun run docs`, from the piece itself -->

A strip of material along one edge of the screen, clear on the inside and strongest at the edge. Along the top or the foot it covers one control's strip. Along a side it covers the column that stands there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `at` | `'top' \| 'right' \| 'bottom' \| 'left'` | required |  |
| `shown` | `boolean` | `true` | Slides it in from its edge, and out again. |
| `shade` | `boolean` | `false` | Darkens along with the blur, for text to stand on. |
| `falloff` | `'top' \| 'right' \| 'bottom' \| 'left'` |  | The side its opacity falls off to, on the curve of the blur, for a strip that ends in the middle of the screen. It runs that much wider there, so what stands on it keeps the full blur. |

<!-- /options -->

## Use

For softening content that scrolls under something, or as the ground a side stands on. Inside a page it blurs only the page.

```svelte
<Edge at="right" shown={hub} shade />
```

Where a strip ends in the middle of the screen, `falloff` names that side, so it never ends in a line. The shade does not fall off with it, so use the two together only on a full side.

It goes on past the screen by `--space-section`, as do the side, the stage and the dimming, and the glass draws the page further out still. So a blur has something real to blur right up to the edge, and nothing has to be set for it.

To make something with its own shape out of the same blur, use `<Surface material="blur">`.
