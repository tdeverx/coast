# Pin

<!-- options: written by `bun run docs`, from the piece itself -->

Four digits, or as many as a code has, each in a piece of glass, hidden as you type or not. The next one to fill is lit. It says when all of them are there. With a `button` it is one before it is asked for, as wide as all of it: the glass splits into the pieces, and they flow back into it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `size` | `'control' \| 'row'` | `'row'` | As high as a row, or as a control where it takes the place of one. |
| `many` | `4 \| 6` | `4` | How many digits: four for a PIN, six for a code. |
| `sent` | `boolean` | `false` | A code that was sent or that an app shows, good for one time only. So it can be read as it is typed, and the browser fills it in from a message. |
| `button` | `{ label: string; icon?: IconName; onclick: () => void }` |  | The button it is until it `asks`. What a press on it does is up to you: ask, or go on for whoever has no PIN. |
| `asks` | `boolean` | `!button` | With `button`: it has split into its pieces and can be typed in. Off, they are one button again. |
| `wide` | `boolean` | `false` | As wide as there is room, and the pieces share it. |
| `onfull` | `(digits: string) => Promise<unknown>` | required | All of them are typed. It keeps them until this is done checking, then starts over. |

<!-- /options -->

## Use

```svelte
<Pin label="PIN for Rowan" onfull={check} />
```

Each digit has a piece of glass of its own, a row high or, with `size="control"`, a control, and the next one to fill is lit while it has the keyboard. A press anywhere on it starts typing.

Call `focus()` on it from the press that asked for the PIN, so a phone brings up its number keys. What went wrong is said by whatever asked, not here.

### From a button

With a `button` nobody is asked before they want to be. It is one button, as wide as all the pieces, and does what you say: go on, or set `asks`. Then the same glass splits into the pieces, and with `asks` off they flow back into it, by the movement of a [Group](Group.md).

```svelte
<Pin label="PIN for Rowan" button={{ label: 'Continue', icon: 'key', onclick: () => (lock ? (asks = true) : enter()) }} {asks} onfull={check} bind:this={pin} />
```

It stands there for everyone, also for whoever has no PIN, so the place never changes. Call `focus()` when it starts to ask. `wide` makes the button and the pieces take all the room there is, like in a side.

A code from an email or an app is the same thing with `many` digits. With `sent` it can be read as it is typed, since it is good only once, and a phone offers to fill it in from the message. Where six are too wide, they give up some of their width.

```svelte
<Pin label="Code from your email" many={6} sent size="control" onfull={check} />
```
