# Stack

<!-- options: written by `bun run docs`, from the piece itself -->

Things one after another. The gap is a name, never a number.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `gap` | `'tight' \| 'nest' \| 'gap' \| 'section'` | `'gap'` |  |
| `across` | `boolean \| 'wrap' \| 'columns'` | `false` | Side by side. `wrap` goes on to the next line when there is no more room, `columns` are as many as fit, each at least one panel wide. |
| `spread` | `boolean` | `false` | Pushes the first and the last to either end. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Any time things sit next to or under each other. Never space them another way.

```svelte
<Stack gap="nest"><Surface size="row" /><Surface size="row" /></Stack>
```

On a page that has more things than fit side by side, `across="wrap"` goes on to the next line, for buttons and other things as wide as what they say. `across="columns"` is for rows, in as many columns as fit.

`tight` for lines that belong together, `nest` inside a container and between an icon and its word, `gap` between things with a body of their own, like buttons on a page, `section` between parts.
