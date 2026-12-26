# Media

<!-- options: written by `bun run docs`, from the piece itself -->

One picture. As a card it is the same height everywhere, and the shape sets the width. A title to open is a `Card`, which stands on this.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` |  |  |
| `name` | `string` | required | Without a picture, a circle shows its first letter. |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle'` | `'poster'` | A circle is for a person, or for a picture that stands in for an icon. |
| `size` | `'card' \| 'control' \| 'fill'` | `'card'` | A card, as high as a control, to stand in a row, or as big as the piece it is in. |
| `framed` | `boolean` | `false` | It stands whole in the middle of a wide picture made of its own colours, so every shape takes the same room. |

<!-- /options -->

## Use

A picture of something, on its own or as part of a piece. A title someone can open is a [Card](Card.md), which adds the badges, the menu and what happens under a pointer. A new kind of artwork is a new shape here and there.

```svelte
<Media shape="poster" art={title.art} name={title.name} />
```

`size="control"` is the same picture small, in a row or a pill. A person is always a `circle`. With `framed` it stands whole in a wide frame made of its own colours, so a list with every shape in it keeps one edge.
