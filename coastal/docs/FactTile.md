# FactTile

<!-- options: written by `bun run docs`, from the piece itself -->

One thing that is always true of something, in a small square: what it is on top, and what it is for this one at the foot. Pressed, it leads to all there is with the same.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `…` | `FactContent` |  |  |
| `fills` | `boolean` | `false` | As large as what it stands in, in place of a square of its own size. |

<!-- /options -->

## Use

For one short thing that is always true of something. [About](About.md) draws one for each of its `facts`, and that is where most of them are.

```svelte
<FactTile icon="calendar" label="Released" value="20 July 2001" />
<FactTile icon="film" label="Studio" value="Low Tide" href={studio} />
```

- A short value is as large as a title. One with a long word in it is as large as a name, so it stays in the square. That also goes for a word that is too long for a smaller square, as on a phone, so a word is never split over two lines.
- One that is longer than a square has room for, or is a `control`, takes the room of two in an `About`.
- For a list of facts to read one after the other, use [Cells](Cells.md).
