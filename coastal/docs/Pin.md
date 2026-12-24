# Pin

<!-- options: written by `bun run docs`, from the piece itself -->

Four digits, hidden as you type. It says when all four are there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `onfull` | `(digits: string) => Promise<unknown>` | required | All four are typed. It keeps them until this is done checking, then starts over. |

<!-- /options -->

## Use

```svelte
<Pin label="PIN for Rowan" onfull={check} />
```

Call `focus()` on it from the press that asked for the PIN, so a phone brings up its number keys. What went wrong is said by whatever asked, not here.
