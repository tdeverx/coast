# Plate

<!-- options: written by `bun run docs`, from the piece itself -->

A box as big as a card, to look at something that only fills what it is in, like a shade. Or a stage, with one thing in the middle of it. For building only.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` |  | A picture on the bottom of it. |
| `shape` | `'wide' \| 'square'` | `'wide'` |  |
| `stage` | `'screen' \| 'half'` |  | Room for one thing to stand in the middle: as high as a screen that still lets on there is more under it, or a box half as high, for above the options in a side. |
| `pattern` | `Pattern` |  | On a stage, in place of a picture: marks on a colour, so it shows how glass bends and blurs. See `tools/pattern.ts`. |
| `wide` | `boolean` | `false` | On a stage: what stands there is a line and gets the width of one. |
| `width` | `number` |  | On a stage: this many px wide instead, or as wide as there is room. |
| `children` | `Snippet` |  | What fills it, or stands in the middle. |

<!-- /options -->

## Use

For the examples in the [reference](../README.md), and for trying a material on a picture.

```svelte
<Plate art={film}><Shade edge="bottom" /></Plate>
```

`stage` stands one thing in the middle, to try its options. `screen` is for a page, `half` for the `preview` of a [Side](Side.md). Glass shows little on black, so give it a `pattern` or a picture.
