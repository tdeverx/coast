# Tiles

<!-- options: written by `bun run docs`, from the piece itself -->

`Tile`s of every size on one grid, four parts wide. The first ones come with the list. After that, each new one comes into focus by itself.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `tiles` | `T[]` | required |  |
| `lit` | `number` |  | Which one the keys are on. |
| `now` | `boolean` | `true` | Whether these are the ones that count, and not the ones that are leaving. |
| `empty` | `string` | required | Said when there is nothing. |
| `onpick` | `(tile: T) => void` | required |  |
| `onpoint` | `(at: number) => void` |  | The pointer is on this one, to take the keys along. |
| `end` | `Snippet<[tile: T]>` |  | What stands at the end of a tile, for those it gives something. |
| `under` | `Snippet<[tile: T]>` |  | A line of its own under a tile. `lower` says which ones have it. |
| `lower` | `(tile: T) => boolean` |  | Which tiles have an `under`. |

<!-- /options -->

## Use

What a [Search](Search.md) opens to. A quarter, half or the whole of a line, by the `fit` of each.

```svelte
<Tiles tiles={found} lit={at} empty="Nothing called that" onpick={open} onpoint={(i) => (at = i)} />
```

They stand `tight` from each other, and the words in them line up with the words above, because `Search` hands down how far that is. For settings and menus, use [Cells](Cells.md).
