# Widget

<!-- options: written by `bun run docs`, from the piece itself -->

One number, what it counts, and what draws it. The number and its word change in their place.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `title` | `string` | required | Stands over it. |
| `number` | `string` | required | As it is said, like `9h 42m`. |
| `word` | `string` | required | What that is, or of when. |
| `children` | `Snippet` | required | Draws it, like `Bars`. |

<!-- /options -->

## Use

A small answer to one question, in a side: how long this week, how much is left. One number says it, and what is in it shows it.

```svelte
<Widget title="Your week" number="9h 42m" word="This week"><Bars label="Your week" {bars} onpoint={(id) => (day = id)} /></Widget>
```

The number and its word change in their place, so they can go along with what is pointed at in it. Leave it out when there is nothing to count: a nought is no answer.
