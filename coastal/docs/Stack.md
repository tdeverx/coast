# Stack

<!-- options: written by `bun run docs`, from the piece itself -->

Things one after another. The gap is a name, never a number.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `gap` | `'tight' \| 'nest' \| 'gap' \| 'section'` | `'gap'` |  |
| `across` | `boolean` | `false` |  |
| `spread` | `boolean` | `false` | Pushes the first and the last to either end. |
| `onsend` | `(what: FormData) => void` |  | Makes it a form: Enter in a `Field` or a `Button` with `submit` sends it. The page stays, what happens next is up to you. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Any time things sit next to or under each other. Never space them another way.

```svelte
<Stack gap="nest"><Surface size="row" /><Surface size="row" /></Stack>
```

`tight` for lines that belong together, `nest` inside a container and between an icon and its word, `gap` between things with a body of their own, like buttons on a page, `section` between parts.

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
