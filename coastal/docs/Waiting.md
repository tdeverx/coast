# Waiting

<!-- options: written by `bun run docs`, from the piece itself -->

What is on its way: empty shapes as large as what will stand there, with one light passing through all of them. So nothing moves when it comes. They only show once it takes a while: what is there in a moment never flashes them.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `as` | `'cards' \| 'note' \| 'tiles' \| 'words' \| 'buttons'` | `'cards'` | A row of `Card`s, a `Note`, the `Tiles` of a list, or the words and the buttons of a `Hero`. |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle' \| 'wall'` | `'poster'` | Of the cards. `wall`: a `World` as a wall. |
| `caption` | `boolean` | `false` | Cards with their name under them. |
| `many` | `number` |  | How many cards or tiles. Without it, cards fill the widest screen and there are three tiles. |
| `label` | `string` | `'Loading'` | What a screen reader says. |

<!-- /options -->

## Use

In the place of what is loading. It is as large as what comes, so nothing moves. One light passes through all of it, the kit's `Shimmer`, so put one round a whole row and not one for each card.

```svelte
<Waiting shape="wide" caption />
```

- **Cards**: in a [Section](Section.md), as `instead`, with the `shape` and `caption` its cards have. `wall` for a row of [World](World.md)s as walls, both take their size from `data-wall`.
- **Notes**: `loading` on a `NoteContent` puts it in the row, in `Rows`, a `Timeline` or anything else that takes notes.
- **Tiles**: `loading` on [Tiles](Tiles.md), for what is still coming from somewhere else.
- **A hero**: `loading` on one of its titles, with `sky: 'dawn'`.
- Its place is there from the start, but the shapes only show after `the wait settles`. Put it in right away and leave the waiting to it.
- What is there already stays. Only what is missing waits.
