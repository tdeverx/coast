# Strip

<!-- options: written by `bun run docs`, from the piece itself -->

A narrow slice of a picture round the one `Card`, for a row where all the parts of one thing stand side by side, like the episodes of a season. One of them can be open, and is as wide as any wide card. It is only the size, and what stands under it. The card stays the same card, and answers as it does anywhere. It is made once it comes near, so a row can hold every episode there is.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | Stands under it while it is open, as under a wide card. |
| `line` | `string` |  |  |
| `short` | `string` |  | Stands under it while it is closed and too narrow for its name, like the number of an episode. |
| `art` | `string \| string[]` |  | A wide picture, or several to try in turn, see `Media`. |
| `open` | `boolean` | `false` | This is the one that is open. |
| `sealed` | `boolean` | `false` | Its picture would give something away, like an episode someone has not seen. It is out of focus until it is open. |
| `children` | `Snippet<[picture: Snippet]>` | required | The `Card`, wide and without a caption. It takes this as its `picture`. |

<!-- /options -->

## Use

Stands round a [Card](Card.md), in a row that shows all the parts of one thing at a glance, like the episodes of a season. It hands the card a `picture` that is cut to its size. All the rest is the card's own: its glass, its badges, its menu and what a press does.

```svelte
<Strip name={episode.name} line="Episode 4, 44 min" short="4" art={episode.wide} open={open === episode.id} sealed={!episode.seen}>
  {#snippet children(picture)}<Card shape="wide" name={episode.name} {picture} slim={open !== episode.id} onclick={go} />{/snippet}
</Strip>
```

- `short` is the number, so every slice says which one it is. Open, it says its name.
- At most one of a row is `open`: at first the one someone is in the middle of. A press opens a closed one, so go to the title only when it is open already.
- Pointing at one that has been seen opens it too. One nobody has seen yet is `sealed`: only its colours show, also in the glass over it, and it opens by a press alone, never because it is pointed at.
- Closed it is as wide as a button with the nested gap round it, and its ends are round. So a badge that is `large` fits in its end, and the card is `slim` until it is open.
- It has room for one badge while it is closed.
- Its card is made when it is half a screen away and stays from then on. So one row can hold a whole show, thousands of episodes long, and each of them has its room from the start. Until then it is one empty element, unless it is `open`.
