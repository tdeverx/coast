# Stack

<!-- options: written by `bun run docs`, from the piece itself -->

Things one after another. The gap is a name, never a number.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `gap` | `'tight' \| 'nest' \| 'gap' \| 'section'` | `'gap'` |  |
| `across` | `boolean \| 'wrap' \| 'columns'` | `false` | Side by side. `wrap` goes on to the next line when there is no more room, `columns` are as many as fit, each at least one panel wide. |
| `spread` | `boolean` | `false` | Pushes the first and the last to either end. |
| `center` | `boolean` | `false` | Everything in the middle, its words too. For the one thing a screen asks. |
| `end` | `boolean` | `false` | Everything at the far end, each as wide as it is. For what belongs to that side, like what was said on a wide `Card`. |
| `onsend` | `(what: FormData) => void` |  | Makes it a form: Enter in a `Field` or a `Button` with `submit` sends it. The page stays, what happens next is up to you. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Any time things sit next to or under each other. Never space them another way.

```svelte
<Stack gap="nest"><Surface size="row" /><Surface size="row" /></Stack>
```

On a page that has more things than fit side by side, `across="wrap"` goes on to the next line, for buttons and other things as wide as what they say. `across="columns"` is for rows, in as many columns as fit.

`tight` for lines that belong together, `nest` inside a container and between an icon and its word, `gap` between things with a body of their own, like buttons on a page, `section` between parts.

`end` puts everything at the far end, each as wide as it is, like the comments on a wide [Card](Card.md). Words of several lines still begin at the left.

With `onsend` it is a form. A form is a `Stack` with [Cells](Cells.md) in it and a line of buttons under them:

```svelte
<Stack onsend={send}>
  <Cells title="Sign in" disabled={sending} state={error ? 'wrong' : undefined} message={error}>
    <Cell icon="user" label="Username"><Field name="name" bind:value={name} required /></Cell>
    <Cell icon="key" label="Password"><Field name="password" kind="password" bind:value={secret} required /></Cell>
  </Cells>
  <Button submit wide tinted icon="arrow" label="Continue" busy={sending} />
</Stack>
```
