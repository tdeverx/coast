# Pin

<!-- options: written by `bun run docs`, from the piece itself -->

Four digits, or as many as a code has, each in a piece of glass, hidden as you type or not. The next one to fill is lit. It says when all of them are there. A `button` can stand in its place for whoever has no PIN: its glass pulls apart to both sides into the pieces, and they flow back to the middle.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `size` | `'control' \| 'row'` | `'row'` | As high as a row, or as a control where it takes the place of one. |
| `many` | `4 \| 6` | `4` | How many digits: four for a PIN, six for a code. |
| `sent` | `boolean` | `false` | A code that was sent or that an app shows, good for one time only. So it can be read as it is typed, and the browser fills it in from a message. |
| `button` | `Snippet<[connected: boolean, from: HTMLElement \| undefined]>` |  | A `Button` that stands there while nothing is asked. Hand it what this gets as `connected` and `from`. |
| `asks` | `boolean` | `!button` | With `button`: the pieces are there to type in. Off, they are one with the button. |
| `wide` | `boolean` | `false` | As wide as there is room, and the pieces share it. |
| `onfull` | `(digits: string) => Promise<unknown>` | required | All of them are typed. It keeps them until this is done checking, then starts over. |

<!-- /options -->

## Use

```svelte
<Pin label="PIN for Rowan" onfull={check} />
```

Each digit has a piece of glass of its own, a row high or, with `size="control"`, a control, and the next one to fill is lit while it has the keyboard. A press anywhere on it starts typing.

Call `focus()` on it from the press that asked for the PIN, so a phone brings up its number keys. What went wrong is said by whatever asked, not here.

### In place of a button

Where some people have a PIN and others do not, a `button` stands in its place for those who do not. It is a [Button](Button.md) like any other. Going from one to the other, its glass pulls apart from the middle to both sides, and the outer pieces split off those halves. Back, all of it flows to the middle, by the movement of a [Group](Group.md).

```svelte
<Pin label="PIN for Rowan" asks={!!person.lock} onfull={check}>
  {#snippet button(connected, from)}<Button tinted icon="arrow" label="Continue" {connected} {from} onclick={enter} />{/snippet}
</Pin>
```

With `wide` the pieces take all the room there is, like in a side. Make the button `wide` too.

A code from an email or an app is the same thing with `many` digits. With `sent` it can be read as it is typed, since it is good only once, and a phone offers to fill it in from the message. Where six are too wide, they give up some of their width.

```svelte
<Pin label="Code from your email" many={6} sent size="control" onfull={check} />
```
