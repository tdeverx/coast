# Stack

<!-- options: written by `bun run docs`, from the piece itself -->

Things one after another. The gap is a name, never a number.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `gap` | `'tight' \| 'nest' \| 'gap' \| 'section'` | `'gap'` |  |
| `across` | `boolean` | `false` |  |
| `spread` | `boolean` | `false` | Pushes the first and the last to either end. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Any time things sit next to or under each other. Never space them another way.

```svelte
<Stack gap="nest"><Surface size="row" /><Surface size="row" /></Stack>
```

`tight` for lines that belong together, `nest` inside a container, `gap` between things, `section` between parts.
