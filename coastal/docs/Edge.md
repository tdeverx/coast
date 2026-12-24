# Edge

<!-- options: written by `bun run docs`, from the piece itself -->

A strip of material along one edge of the screen, clear on the inside and strongest at the edge. Along the top or the foot it covers one control's strip. Along a side it covers the column that stands there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `at` | `'top' \| 'right' \| 'bottom' \| 'left'` | required |  |
| `shown` | `boolean` | `true` | Slides it in from its edge, and out again. |
| `shade` | `boolean` | `false` | Darkens along with the blur, for text to stand on. |

<!-- /options -->

## Use

For softening content that scrolls under something, or as the ground a side stands on. Inside a page it blurs only the page.

```svelte
<Edge at="right" shown={hub} shade />
```

To make something with its own shape out of the same blur, use `<Surface material="blur">`.
