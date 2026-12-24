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

| Role | For | Weight |
| --- | --- | --- |
| `hero` | The one name a page is about | 800 |
| `title` | The name of a part of the page, or of something big | 800 |
| `body` | Names, buttons and facts. What you read first in a row | 650 |
| `small` | The line under something, usually `quiet` | 600 |

`quiet` is never a grey. It is the text's own colour at `--opacity-shade`, so the picture or glass under it tints it, and it follows when the text turns dark. Do not put `quiet` inside `quiet`, it would fade twice.

Text is bold unless it only explains something else. What matters less gets smaller and `quiet`, never a weight of its own. There is no role for a long piece of reading yet, `body` is too heavy for more than two lines.
