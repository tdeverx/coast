# Pin

<!-- options: written by `bun run docs`, from the piece itself -->

Four digits, or as many as a code has, each in a piece of glass, hidden as you type or not. The next one to fill is lit. It says when all of them are there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `size` | `'control' \| 'row'` | `'row'` | As high as a row, or as a control where it takes the place of one. |
| `many` | `4 \| 6` | `4` | How many digits: four for a PIN, six for a code. |
| `sent` | `boolean` | `false` | A code that was sent or that an app shows, good for one time only. So it can be read as it is typed, and the browser fills it in from a message. |
| `onfull` | `(digits: string) => Promise<unknown>` | required | All of them are typed. It keeps them until this is done checking, then starts over. |

<!-- /options -->

## Use

```svelte
<Pin label="PIN for Rowan" onfull={check} />
```

Each digit has a piece of glass of its own, a row high or, with `size="control"`, a control, and the next one to fill is lit while it has the keyboard. A press anywhere on it starts typing.

Call `focus()` on it from the press that asked for the PIN, so a phone brings up its number keys. What went wrong is said by whatever asked, not here.

A code from an email or an app is the same thing with `many` digits. With `sent` it can be read as it is typed, since it is good only once, and a phone offers to fill it in from the message. Six of them fit a panel with `size="control"`.

```svelte
<Pin label="Code from your email" many={6} sent size="control" onfull={check} />
```
