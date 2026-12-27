# Voice

<!-- options: written by `bun run docs`, from the piece itself -->

What people make of a title, for the one `Card` in it: what someone said about it, or where two of them stand on the same five stars. It is only what stands round the card. The card stays the same card.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `text` | `string` |  | What the first of them said. |
| `art` | `string` |  | What it was said about, for the colour of the bubble. |
| `who` | `Face[]` | required |  |
| `given` | `number[]` |  | The stars of each, from 1 to 5, in place of a `text`. |
| `children` | `Snippet` | required | The `Card`. |

<!-- /options -->

# Voice

<!-- options -->

## Use

A concept, not approved. Stands round a [Card](Card.md): a wide one for something said, a poster for stars.

```svelte
<Voice text="I missed my stop." art={film.wide} who={[june]}><Card shape="wide" … /></Voice>
<Voice given={[1, 5]} who={[you, june]}><Card … /></Voice>
```

- The bubble is no glass, since there is one for every card in the row. In a chat it is a [Bubble](Bubble.md).
- Say both ratings in the name or the line of the card too: a screen reader does not see where someone stands.
