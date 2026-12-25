# Pin

<!-- options: written by `bun run docs`, from the piece itself -->

Four digits, each in a piece of glass, hidden as you type. The next one to fill is lit. It says when all four are there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `size` | `'control' \| 'row'` | `'row'` | As high as a row, or as a control where it takes the place of one. |
| `onfull` | `(digits: string) => Promise<unknown>` | required | All four are typed. It keeps them until this is done checking, then starts over. |

<!-- /options -->

## Use

```svelte
<Pin label="PIN for Rowan" onfull={check} />
```

Each digit has a piece of glass of its own, a row high or, with `size="control"`, a control, and the next one to fill is lit while it has the keyboard. A press anywhere on it starts typing.

Call `focus()` on it from the press that asked for the PIN, so a phone brings up its number keys. What went wrong is said by whatever asked, not here.
