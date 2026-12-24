# Text

<!-- options: written by `bun run docs`, from the piece itself -->

All text. A role sets size, weight and line height together. The colour is that of the page, or what the glass under it calls for.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `role` | `'hero' \| 'title' \| 'body' \| 'small'` | `'body'` |  |
| `quiet` | `boolean` | `false` |  |
| `counts` | `boolean` | `false` | For a number that changes: every digit is as wide as the next, so nothing shifts. |
| `as` | `'span' \| 'p' \| 'h1' \| 'h2' \| 'h3'` | `'span'` |  |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

All text. If a role does not fit, the text is in the wrong place.

```svelte
<Text as="h2" role="title">Carry on</Text>
```

On glass the text turns dark when what is behind the glass is light and even, and back again. Icons do the same. Nothing has to be set for it, as long as nothing sets a colour.

`role` is how it looks, `as` is what it means.

A clock, a count or a price that changes uses `counts`.
