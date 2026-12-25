# Shade

<!-- options: written by `bun run docs`, from the piece itself -->

Darkens what is behind it: evenly, or towards one edge on the same curve as the blur. Or lights it, where a picture is missing.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `edge` | `'top' \| 'right' \| 'bottom' \| 'left'` |  | Leave it out to darken evenly. |
| `solid` | `boolean` | `false` | Ends in the page colour, so a picture runs into the page. |
| `glow` | `string` |  | A colour. Its light instead of a dark, for where there should be a picture and there is none. |
| `from` | `'side' \| 'top'` | `'side'` | Where the light comes in: where a sun would be, or over the top edge, as if it stood behind the bar. |

<!-- /options -->

## Use

Behind text on a picture, or behind a dialog.

```svelte
<Shade edge="bottom" solid />
```

`glow` with a colour stands in for a picture that is not there. For words on a picture there is `Veil`.
