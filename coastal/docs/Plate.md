# Plate

<!-- options: written by `bun run docs`, from the piece itself -->

A box as big as a card, to look at something that only fills what it is in, like a shade. For building only.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` |  | A picture on the bottom of it. |
| `shape` | `'wide' \| 'square'` | `'wide'` |  |
| `children` | `Snippet` |  | What fills it. |

<!-- /options -->

## Use

For the examples in the [reference](../README.md), and for trying a material on a picture.

```svelte
<Plate art={film}><Shade edge="bottom" /></Plate>
```
