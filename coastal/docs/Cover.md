# Cover

<!-- options: written by `bun run docs`, from the piece itself -->

A book, a comic or an album as the thing itself, standing there whole: a book with its pages, a comic as thin as one is, a sleeve with its record coming out. It is as high as what it stands in. Pointed at, it turns to whoever looks.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` | required | Its cover. |
| `as` | `'book' \| 'comic' \| 'record'` | `'book'` |  |
| `thick` | `number` | `0.5` | How many pages a `book` has, from 0 to 1. |

<!-- /options -->

## Use

In the hero of a book, a comic or an album: hand it to a [Hero](Hero.md) as `cover`, which stands it at the right with the same cover out of focus behind. This is for the one thing a page is about. In a row an album is a [Card](Card.md) or a [Deck](Deck.md).

```svelte
<Hero titles={[{ id: 'low-sun', name: 'Low Sun', facts: ['June Alder', '320 pages'], cover: { art, thick: 0.5 } }]} />
<Cover {art} as="record" />
```
