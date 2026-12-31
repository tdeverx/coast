# Title

<!-- options: written by `bun run docs`, from the piece itself -->

What something is called, as large as it can be: its logo when it has one, or else its name, in the largest size that takes two lines.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `logo` | `string` |  | A picture of its name, see-through round it. When it cannot be shown, the name is. |
| `reads` | `boolean` | `false` | The logo was drawn for any page, like that of a network or a studio, and may be black on black here. What would be lost gets the colour of the words, and the rest keeps its own. One that cannot be read at all gives way to the name. |
| `as` | `'h1' \| 'h2' \| 'h3' \| 'p'` | `'h1'` |  |

<!-- /options -->



## Use

The name of a thing at the top of its own place, like a `Hero`. The lettering of a logo can be up to two lines high, and stands exactly where a name would: see [Logo](Logo.md). A name takes the largest of three sizes that needs no more than two lines, and only the longest end in three dots.

```svelte
<Title name="Saltglass" logo={picture} />
```

- **`reads`** is for a logo that was not drawn for a dark picture, like that of a network or a studio. Those are often black. What would be lost on the page gets the colour of the words around it, and every colour that can be seen stays: a red one stays red, and black words beside a red box turn white. By day it is the other way round. What a dark drawing goes round is left open, so it stays a drawing.
- One that is a whole picture with nothing see-through, that does not load, or that may not be looked at gives way to the name.
- A logo of a title is drawn for its own picture and needs none of this.
