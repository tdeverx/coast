# MosaicPiece

<!-- options: written by `bun run docs`, from the piece itself -->

One piece of a `Mosaic`: its part of the picture, or the dark in its place.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `line` | `string` |  |  |
| `done` | `boolean` | `false` |  |
| `art` | `string` | required |  |
| `place` | `{ left: number; top: number; wide: number; high: number }` | required | Where it lies in the picture, each from 0 to 1. |
| `near` | `boolean` | required |  |
| `onpoint` | `() => void` | required |  |
| `onclick` | `() => void` | required |  |

<!-- /options -->

## Use

A concept, not approved. Only in a [Mosaic](Mosaic.md), which says where it lies.

```svelte
<MosaicPiece name="Every key" {art} place={{ left: 0, top: 0, wide: 0.25, high: 0.5 }} near={false} onpoint={() => (at = 0)} onclick={() => (at = 0)} />
```
