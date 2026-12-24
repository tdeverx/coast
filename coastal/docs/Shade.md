# Shade

<!-- options: written by `bun run docs`, from the piece itself -->

Darkens what is behind it: evenly, or towards one edge on the same curve as the blur.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `edge` | `'top' \| 'right' \| 'bottom' \| 'left'` |  | Leave it out to darken evenly. |
| `solid` | `boolean` | `false` | Ends in the page colour, so a picture runs into the page. |

<!-- /options -->

## Use

Behind text on a picture, or behind a dialog.

```svelte
<Shade edge="bottom" solid />
```
