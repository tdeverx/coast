# Deck

<!-- options: written by `bun run docs`, from the piece itself -->

Several pictures as one thing to open: a collection as a pile that fans out, two films as one evening, or an album as a sleeve with its record in it. It answers like a `Card`, and the rest of its row steps back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `line` | `string` |  |  |
| `arts` | `string[]` | required | The front one first. A pile shows three, a pair two, a record one. |
| `as` | `'pile' \| 'pair' \| 'record'` | `'pile'` |  |
| `aside` | `boolean` | `false` | Another one beside it is pointed at. |
| `onclick` | `() => void` |  |  |
| `onpoint` | `(is: boolean) => void` |  | The pointer or the keyboard comes to it, or leaves. |

<!-- /options -->

## Use

A concept, not approved. Several pictures that are opened as one. One title is a [Card](Card.md).

```svelte
<Deck name="Lighthouse Trilogy" line="3 films" arts={[one, two, three]} onclick={open} />
<Deck as="pair" name="Night Ferry + Low Sun" line="3 h 41 together" arts={[ferry.wide, sun.wide]} />
<Deck as="record" name="Slow Harbour" line="June Alder" arts={[album.art]} />
```

- A pile takes tall pictures, a pair takes wide ones, a record a square one.
- How many there are goes in `line`: a pile never shows more than three.
