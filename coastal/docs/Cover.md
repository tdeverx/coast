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

A concept, not approved. In the hero of a book, a comic or an album: hand it to a [Hero](Hero.md) as `cover`, which stands it at the right with the same cover out of focus behind. In the [FullPlayer](FullPlayer.md) a `Playing` with `as` shows it too. In a row a book is a [Spine](Spine.md) and an album is a `Card` with its record, so this is for the one thing a page is about.

```svelte
<Hero titles={[{ id: 'low-sun', name: 'Low Sun', facts: ['June Alder', '320 pages'], cover: { art, thick: 0.5 } }]} />
<Cover {art} as="record" />
```
