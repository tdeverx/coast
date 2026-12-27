# Strip

<!-- options: written by `bun run docs`, from the piece itself -->

A strip of a picture round the one `Card`, for a row where the size of each says something: how long it takes, how often it was chosen, or which one you are at. It is only the size, and what stands over and under it. The card stays the same card, and answers as it does anywhere.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | Stands under it, as under a wide card, where it is wide enough for words. A `bar` opens to a poster, which says its own. |
| `line` | `string` |  |  |
| `short` | `string` |  | For a `slice`: what stands under it while it is closed and too narrow for its name, like the number of an episode. |
| `art` | `string` |  | A wide picture. For a `bar` a tall one. |
| `as` | `'slice' \| 'length' \| 'bar'` | `'slice'` | `slice`: narrow, and as wide as a wide card once it is `open`. `length`: as wide as it is long. `bar`: as high as it was chosen, and as wide as a poster while it is pointed at. |
| `part` | `number` | `1` | How long or how high, where 1 is as wide as a wide card or as high as any card. |
| `done` | `number` |  | How far someone is in it, from 0 to 1. What is still to come is dark. |
| `open` | `boolean` | `false` | For a `slice`: this is the one that is open. |
| `count` | `string` |  | For a `bar`: what its height stands for, on top of it. |
| `faces` | `Face[]` | `[]` | For a `bar`: who they are, in place of the count. |
| `children` | `Snippet<[picture: Snippet]>` | required | The `Card`, wide and without a caption. It takes this as its `picture`. |

<!-- /options -->

## Use

A `slice` is approved (idea 7, for episodes above all), `length` and `bar` are concepts. Stands round a [Card](Card.md), for a row where the size of each title says something. It hands the card a `picture` that is cut to that size. All the rest is the card's own: its glass, its badges, its menu and what a press does.

```svelte
<Strip name={film.name} art={film.wide} open={open === film.id}>
  {#snippet children(picture)}<Card shape="wide" name={film.name} {picture} onpoint={(is) => { if (is) open = film.id; }} onclick={go} />{/snippet}
</Strip>
<Strip as="length" name={film.name} line="1 hr 54 min" art={film.wide} part={114 / 150} done={0.4}>…</Strip>
<Strip as="bar" name={film.name} art={film.tall} part={plays / most} count={`${plays}`}>…</Strip>
```

- Its name stands under it, as under any wide picture. What is too narrow for words opens when it is pointed at, and says its name then. A `bar` opens to a poster, which says its own.
- For episodes `short` is the number, so every slice says which one it is. The one to watch next is open at first.
- Of a row of slices one is always `open`. A finger opens one with a tap, so go to the title only when it is open already.
- What is closed or low has no room for badges, so leave them out there.
- Bars start at nothing: `part` is the count over the highest count, or the picture lies. Their `Section` is `foot`.
- `done` is for one title in a row of many. For one thing with parts, like a series, use a [Tracker](Tracker.md).
