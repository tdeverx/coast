# Text

<!-- options: written by `bun run docs`, from the piece itself -->

All text. A role sets size, weight and line height together. The colour is that of the page, or what the glass under it calls for.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `role` | `'hero' \| 'long' \| 'title' \| 'body' \| 'read' \| 'small'` | `'body'` | `long` is for a hero's name that needs more room, `read` for sentences. |
| `quiet` | `boolean` | `false` | Steps back: the line under something, or a value beside its name. |
| `counts` | `boolean` | `false` | For a number that changes: every digit is as wide as the next, so nothing shifts. |
| `long` | `boolean` | `false` | More than a line or two, like an explanation: it never gets wider than reads well. |
| `inline` | `boolean` | `false` | One of several that make up a sentence together, each with its own ink. They stand in one that is not. |
| `lines` | `1 \| 2 \| 3` |  | No more lines than this. Whatever does not fit ends in dots. |
| `as` | `'span' \| 'p' \| 'h1' \| 'h2' \| 'h3' \| 'pre'` | `'span'` | What it means, which changes nothing about how it looks. Only `pre` keeps its lines as they were written, for code. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

All text. If a role does not fit, the text is in the wrong place.

```svelte
<Text as="h2" role="title">Carry on</Text>
```

On glass the text turns dark when what is behind the glass is light and even, and back again. Icons do the same. Nothing has to be set for it, as long as nothing sets a colour.

`role` is how it looks, `as` is what it means.

`lines` is for a name or a line that has no more room than that: it ends in dots.

`as="pre"` is for code: it keeps its lines and spaces, and still wraps when there is no more room.

`long` is for an explanation on a page with room for more than reads well.

A clock, a count or a price that changes uses `counts`.

| Role | For | Weight |
| --- | --- | --- |
| `hero` | The one name a page is about | 800 |
| `title` | The name of a part of the page, or of something big | 800 |
| `body` | Names, buttons and facts. What you read first in a row | 650 |
| `long` | The one name a page is about, when it is too long for `hero` | 800 |
| `read` | Sentences, like an explanation | 500 |
| `small` | The line under something, usually `quiet` | 600 |

`quiet` is never a grey. It is the text's own colour let through, so the picture or glass under it tints it, and it follows when the text turns dark.

How much of it there is has six levels, the same for text and icons, on glass and off it. They are in `tokens/ink.css`. Nobody picks one: a control says what state it is in, and everything written in it follows.

| Level | How much | When |
| --- | --- | --- |
| Whole | 100% | What you read and cannot press, and what is in the colour of the tint it stands on |
| Over | 80% | Pointed at, reached by keyboard, or on. The shimmer makes it whole where it passes |
| Rest | 70% | Anything you can press |
| Press | 60% | Held down, with the text and icon a little out of focus (`--blur-press`) |
| Quiet | 60% | The line under something. In a control it is never more than the control's own level |
| Off | 40% | Cannot be used now, or is busy |

Levels never add up, so a quiet line in a resting button is 60% and not 60% of 70%. Pictures and glass in a control keep all of themselves. Do not put a `Text` inside a `Text`, that would fade twice.

Text is bold unless it only explains something else. What matters less gets smaller and `quiet`, never a weight of its own. For more than two lines `body` is too heavy, so that is `read`.
