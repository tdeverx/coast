# Stub

<!-- options: written by `bun run docs`, from the piece itself -->

A ticket round the one `Card`: when someone saw it, and with whom. Its paper is the picture once more, blurred, in one piece across both parts. The stub under the holes comes a little loose when it is pointed at. The card stays the same card, and answers as it does anywhere.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `day` | `string` | required | When it was. |
| `line` | `string` |  | Where, or at what time. |
| `art` | `string` |  | What its paper is made of: the picture of the card. |
| `faces` | `Face[]` | `[]` | Who else was there. |
| `wide` | `boolean` | `false` | As wide as a panel, and its card with it, for one that has a page to itself. Its card is a `wide` one. |
| `onclick` | `() => void` |  | Pressing the stub does this, the same as its card. The keyboard and screen readers have the card for it. |
| `children` | `Snippet` | required | The `Card`. |

<!-- /options -->

## Use

Approved, for a watch party and nothing else. Stands round a wide [Card](Card.md) with its words inside, in a row of the parties someone was at or of those that are planned, and on its own for one of them.

```svelte
<Stub day="Fri 25 Dec, 21:10" line="With Ana" art={film.wide} {faces} onclick={open}><Card shape="wide" caption="inside" name={film.name} art={film.wide} {menu} onclick={open} /></Stub>
```

- `wide` is for the page of one party. On a phone narrower than a panel it is as wide as the page, and the card gets smaller with it.
- The ticket keeps room below the stub for the far end to drop when someone points at it. The row needs no extra padding.
- `faces` are only the others. What someone saw alone gets no ticket.
- `art` gives it its colour. Without it the paper is plain grey. There is no other colour to pick: a ticket always looks like what is on.
- It is not glass: a row of tickets would be two pieces of it for each, and glass has no holes.
- What it says starts at its left, also where the ticket itself stands in the middle.
- A card that is `alone` makes it a large one, for the ticket a page is about. The paper is as wide round it as round a small one.
- `onclick` is for a ticket whose stub opens the same as its card, like a planned party. Give both the same one.
