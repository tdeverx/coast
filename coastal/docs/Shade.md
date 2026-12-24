# Shade

<!-- options: written by `bun run docs`, from the piece itself -->

Darkens what is behind it: evenly, towards one edge on the same curve as the blur, or out of the corner where words stand on a picture.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `edge` | `'top' \| 'right' \| 'bottom' \| 'left'` |  | Leave it out to darken evenly. |
| `words` | `Exclude<Fall, 'corner'>` |  | For a picture with words on it, where the dark holds on longer than the blur's curve: under the words at its foot, or evenly, where it runs into the page. |
| `solid` | `boolean` | `false` | Ends in the page colour, so a picture runs into the page. |
| `pool` | `boolean` |  | Out of the corner at the foot where words start, and gone before it reaches the other side. |
| `glow` | `boolean` | `false` | The light of its `tint` instead of a dark, for where there should be a picture and there is none. |
| `share` | `number` | `1` | With `pool`: how much of it there is, from 0 to 1. |
| `tint` | `string` |  | With `glow`: its colour, out of the picture that is not there. |

<!-- /options -->

## Use

Behind text on a picture, or behind a dialog.

```svelte
<Shade edge="bottom" solid />
```

`pool` is for words in the corner of a picture that has to stay bright on the other side, and `share` is how much of it that picture needs. `words` is for a picture with words on it, where the dark follows `onPicture` in `tokens/materials.ts` and not the one curve. `glow` with a `tint` stands in for a picture that is not there.
