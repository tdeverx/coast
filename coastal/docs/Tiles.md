# Tiles

<!-- options: written by `bun run docs`, from the piece itself -->

`Tile`s of every size on one grid, four parts wide. The first ones come with the list. After that, each new one comes into focus by itself.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `tiles` | `T[]` | required |  |
| `lit` | `number` |  | Which one the keys are on. |
| `now` | `boolean` | `true` | Whether these are the ones that count, and not the ones that are leaving. |
| `empty` | `string \| Snippet` | required | Said when there is nothing, or an `Empty` that also says what to do about it. |
| `loading` | `number` | `0` | How many more are on their way, like from somewhere else. While there are, it does not say there is nothing. |
| `onend` | `() => void` |  | Those on their way are about to come into sight, so they can be asked for. Said again whenever the tiles changed and that is still so. |
| `onpick` | `(tile: T) => void` | required |  |
| `onpoint` | `(at: number) => void` |  | The pointer is on this one, to take the keys along. |
| `end` | `Snippet<[tile: T]>` |  | What stands at the end of a tile, for those it gives something. |
| `under` | `Snippet<[tile: T]>` |  | A line of its own under a tile. `lower` says which ones have it. |
| `lower` | `(tile: T) => boolean` |  | Which tiles have an `under`. |
| `card` | `Snippet<[tile: T, lit: boolean]>` |  | Draws a title as the `Card` it is everywhere else, in a line. Hears whether the keys are on it. `carded` says which ones. |
| `carded` | `(tile: T) => boolean` |  | Which tiles are a `card`. |

<!-- /options -->

## Use

What a [Search](Search.md) opens to. A quarter, half or the whole of a line, by the `fit` of each.

```svelte
<Tiles tiles={found} lit={at} empty="Nothing called that" onpick={open} onpoint={(i) => (at = i)} />
```

They stand `tight` from each other, and the words in them line up with the words above, because `Search` hands down how far that is. For settings and menus, use [Cells](Cells.md).

`empty` can also be a snippet with an [Empty](Empty.md), when there is something to do about it. `loading` is how many more are on their way: those that are there stay, and that many empty ones shimmer under them. With `onend` they are only asked for once someone gets that far.

A title is a [Card](Card.md) everywhere, so also here: `card` draws those that `carded` says are one. The keys still walk over them like over any other.
