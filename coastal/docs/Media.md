# Media

<!-- options: written by `bun run docs`, from the piece itself -->

The one media card. Same height everywhere, the shape sets the width.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` |  |  |
| `name` | `string` | required |  |
| `shape` | `'poster' \| 'wide' \| 'square'` | `'poster'` |  |

<!-- /options -->

## Use

Every title, whatever it is. A new kind of artwork is a new shape here, never a new card.

```svelte
<Media shape="poster" art={title.art} name={title.name} />
```
