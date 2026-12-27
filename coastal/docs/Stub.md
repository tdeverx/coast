# Stub

<!-- options: written by `bun run docs`, from the piece itself -->

A glass ticket round the one `Card`: when someone saw it, and with whom. The glass has the colours of the picture, and is drawn in where it is torn. Pointed at, the stub pulls away. The card stays the same card, and answers as it does anywhere.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `day` | `string` | required | When it was. |
| `line` | `string` |  | Where, or at what time. |
| `art` | `string` |  | What shines through the glass: the picture of the card, or a wide one of the same. |
| `faces` | `Face[]` | `[]` | Who else was there. |
| `children` | `Snippet` | required | The `Card`. |

<!-- /options -->

## Use

A concept, not approved. Stands round a [Card](Card.md) in a row of what someone has seen.

```svelte
<Stub day="25 Dec" line="21:10" art={film.tall} {faces}><Card name={film.name} art={film.tall} {menu} onclick={open} /></Stub>
```

- `faces` are only the others. Someone who saw it alone has none.
- `art` is what gives the glass its colour. Over a black page it is only a dark sheet without it.
