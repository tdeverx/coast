# Film

<!-- options: written by `bun run docs`, from the piece itself -->

One frame of a strip of film, for the one `Card` in it: the holes above and under it run on into the next one, and the year is printed on the edge. The card stays the same card, without a corner of its own.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` | required | A wide picture. |
| `edge` | `string` |  | What is printed on the edge, like the year. |
| `children` | `Snippet<[picture: Snippet]>` | required | The `Card`. It takes this as its `picture`. |

<!-- /options -->

## Use

A concept, not approved. Stands round each [Card](Card.md) in a row that runs through the years of one studio or one person. The strip runs on from one to the next, so every card in the row has one.

```svelte
<Film art={film.wide} edge="1974">{#snippet children(picture)}<Card shape="wide" name={film.name} {picture} onclick={open} />{/snippet}</Film>
```
