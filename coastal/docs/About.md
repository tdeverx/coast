# About

<!-- options: written by `bun run docs`, from the piece itself -->

What there is to know about something, in one panel: its story, a sentence under that, and a small square for everything that is always true of it. With `art` it stands on its own colours beside a still. Its squares always fill their rows, however many there are.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `id` | `string` | `''` | What it is about. Another one comes into focus in its place. |
| `story` | `string` |  | All of it, however long. |
| `said` | `SaidPart[]` | `[]` | One or more sentences under it, in parts: a string is what holds the names together, and a name can lead somewhere. |
| `facts` | `FactContent[]` | `[]` | What is always true of it, each in a square. |
| `art` | `string` |  | A wide picture of it. Left out, or when it does not load, the panel is plain. |

<!-- /options -->

## Use

At the foot of the page of one thing, in a [Section](Section.md) with `list="whole"`. It says what the top of the page has no room for.

```svelte
<About id={film.id} story={film.story} art={still}
  said={['A match because you love ', { text: 'Fantasy', href: '/genres/Fantasy' }, '.']}
  facts={[{ icon: 'calendar', label: 'Released', value: '20 July 2001' }, { icon: 'star', label: 'You', control: stars }]} />
```

- Every fact is a square of its own, a [FactTile](FactTile.md). Put a control first, then what is about whoever looks, then what is always true.
- Rows of squares are always full. The last of a row takes what is left of it, so there is no hole and nothing to count.
- Give `art` only a wide picture. A cover is cut to a strip, so leave it out and the panel is plain.
- Whatever is missing leaves no gap. With squares alone, or a story alone, it is still one panel.
- `said` is for why, not for facts again. A string steps back and a name is bright, see [SaidName](SaidName.md).
- How it is laid out goes by its own width, so it is right in a `Side` too.
