# Media

<!-- options: written by `bun run docs`, from the piece itself -->

The one media card. The same height everywhere, and the shape sets the width.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` |  |  |
| `name` | `string` | required | Without a picture, a circle shows its first letter. |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle'` | `'poster'` | A circle is for a person, or for a picture that stands in for an icon. |
| `size` | `'card' \| 'control' \| 'fill'` | `'card'` | A card, as high as a control, to stand in a row, or as big as the piece it is in. |

<!-- /options -->

## Use

Every title, whatever it is. A new kind of artwork is a new shape here, never a new card.

```svelte
<Media shape="poster" art={title.art} name={title.name} />
```

`size="control"` is the same picture small, in a row or a pill. A person is always a `circle`.
