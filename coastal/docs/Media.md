# Media

<!-- options: written by `bun run docs`, from the piece itself -->

One picture. As a card it is the same height everywhere, and the shape sets the width. A title to open is a `Card`, which stands on this. A picture that does not load counts as none: the next one it was given is tried, and after the last the icon of what it is stands there, never the browser's broken picture.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string \| string[]` |  | Its picture, or several to try in turn: the next one is only asked for when the one before did not load. |
| `name` | `string` | required | Without a picture, a circle shows its first letter. |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle'` | `'poster'` | A circle is for a person, or for a picture that stands in for an icon. |
| `size` | `'card' \| 'control' \| 'fill'` | `'card'` | A card, as high as a control, to stand in a row, or as big as the piece it is in. |
| `icon` | `IconName` |  | What it is, like a film or a book, drawn where no picture is or none loaded. |
| `says` | `string` |  | Words in its place where it has neither a picture nor an icon: a name, or its first letter. |

<!-- /options -->

## Use

A picture of something, on its own or as part of a piece. A title someone can open is a [Card](Card.md), which adds the badges, the menu and what happens under a pointer. A new kind of artwork is a new shape here and there.

```svelte
<Media shape="poster" art={title.art} name={title.name} />
```

`size="control"` is the same picture small, in a row or a pill. A person is always a `circle`.
