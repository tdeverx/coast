# Shade

<!-- options: written by `bun run docs`, from the piece itself -->

Darkens what is behind it: evenly, towards one edge on the same curve as the blur, or out of the corner where words stand on a picture.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `edge` | `'top' \| 'right' \| 'bottom' \| 'left'` |  | Leave it out to darken evenly. |
| `solid` | `boolean` | `false` | Ends in the page colour, so a picture runs into the page. |
| `pool` | `boolean` |  | Out of the corner at the foot where words start, and gone before it reaches the other side. |
| `glow` | `boolean` | `false` | The light of its `tint` instead of a dark, for where there should be a picture and there is none. |
| `tint` | `string` |  | A colour out of the picture. The dark then is a dark of that colour. |

<!-- /options -->

## Use

Behind text on a picture, or behind a dialog.

```svelte
<Shade edge="bottom" solid />
```

`pool` is for words in the corner of a picture that has to stay bright on the other side, and `tint` gives the dark a colour out of that picture. `glow` with a `tint` stands in for a picture that is not there.
