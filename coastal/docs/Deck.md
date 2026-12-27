# Deck

<!-- options: written by `bun run docs`, from the piece itself -->

Several pictures as one thing to open: a collection as a pile that fans out, as many as there are left as a pile that is as thick, two films as one evening, someone with what they are in, or an album as a sleeve with its record in it. It answers like a `Card`, and the rest of its row steps back. Its name stands under it, since it is the name of none of the pictures.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `line` | `string` |  |  |
| `arts` | `string[]` | required | The front one first. A `pile` shows three, a `pair` two, a `record` one. Someone's own picture comes first in `person`, then two of what they are in. A `stack` goes round through all it gets. |
| `as` | `'pile' \| 'stack' \| 'pair' \| 'person' \| 'record'` | `'pile'` |  |
| `many` | `number` | `1` | How many lie in a `stack`. Above twelve it gets no thicker. |
| `onclick` | `() => void` |  |  |
| `onpoint` | `(is: boolean) => void` |  | The pointer or the keyboard comes to it, or leaves. |

<!-- /options -->

## Use

A `pile` and a `record` are approved, the other three are concepts. Several pictures that are opened as one. One title is a [Card](Card.md). Their `Section` is `foot`.

```svelte
<Deck name="Lighthouse Trilogy" line="3 films" arts={[one, two, three]} onclick={open} />
<Deck as="stack" name="Winterkeep" line="8 episodes left" many={8} arts={[winter.tall]} />
<Deck as="pair" name="Night Ferry + Low Sun" line="3 h 41 together" arts={[ferry.wide, sun.wide]} />
<Deck as="person" name="Ada Finch" line="7 films" arts={[ada.face, ferry.tall, sun.tall]} />
<Deck as="record" name="Slow Harbour" line="June Alder" arts={[album.art]} />
```

- In a [Section](Section.md) the one that opens lies over what is next to it, on both sides.
- A `pile` and a `stack` take tall pictures, a `pair` wide ones, a `record` a square one, and a `person` a face and then two tall ones.
- How many there are goes in `line`: a pile never shows more than three, and a stack gets no thicker than twelve.
