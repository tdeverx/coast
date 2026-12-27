# Stub

<!-- options: written by `bun run docs`, from the piece itself -->

A ticket round the one `Card`: when someone saw it, and with whom. Its paper is the picture once more, blurred. The stub under the holes comes a little loose when it is pointed at. The card stays the same card, and answers as it does anywhere.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `day` | `string` | required | When it was. |
| `line` | `string` |  | Where, or at what time. |
| `art` | `string` |  | What its paper is made of: the picture of the card. |
| `faces` | `Face[]` | `[]` | Who else was there. |
| `children` | `Snippet` | required | The `Card`. |

<!-- /options -->

## Use

Approved, for a watch party and nothing else. Stands round a [Card](Card.md) in a row of the parties someone was at, and on its own for one that is planned.

```svelte
<Stub day="25 Dec" line="21:10" art={film.tall} {faces}><Card name={film.name} art={film.tall} {menu} onclick={open} /></Stub>
```

- `faces` are only the others. What someone saw alone gets no ticket.
- `art` gives it its colour. Without it the paper is plain grey.
- It is not glass: a row of tickets would be two pieces of it for each, and glass has no holes.
- What it says starts at its left, also where the ticket itself stands in the middle.
- A card that is `alone` makes it a large one, for the ticket a page is about. The paper is as wide round it as round a small one.
