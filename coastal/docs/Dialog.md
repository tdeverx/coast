# Dialog

<!-- options: written by `bun run docs`, from the piece itself -->

One thing to answer or fill in before going on, in the middle of the screen. Everything behind it is dark and out of reach. Write it down next to what opens it. `Frame` draws it in the dialog layer.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | `$bindable(false)` | Also turns off by itself when someone sends it away. |
| `title` | `string` | required | What it is about, or what it asks. |
| `message` | `string` |  | What happens then, in a sentence or two. |
| `alert` | `boolean` | `false` | Something is lost or cannot be undone. A screen reader then reads the message out at once. |
| `wide` | `boolean` | `false` | Twice as wide, for what needs the room, like a search with its results. |
| `busy` | `boolean` | `false` | Is doing it, and cannot be sent away meanwhile. |
| `actions` | `Snippet` |  | `Button`s along the foot, which stay in sight: first the way back, last the one it is about. |
| `onsend` | `(what: FormData) => void` |  | Makes it a form: Enter in a `Field` or a `Button` with `submit` sends it. It stays open, what happens next is up to you. |
| `onclose` | `() => void` |  | It is out of sight, whoever closed it. The moment to forget what it was about. |
| `children` | `Snippet` |  | What there is to fill in or read. It scrolls when there is more than fits. What is only there now and then goes in a `Swap`. |

<!-- /options -->

## Use

For something that has to be answered or filled in before anything else, like a question before something is lost, or a short form. What can wait is a [Note](Note.md), and a choice next to what was pressed is a `menu`.

Write it down next to what opens it, anywhere in the `Frame`. It is drawn in the dialog layer. Outside a `Frame` there is no such layer and nothing would show, so it says that in the console.

```svelte
<Button label="Remove" danger opens="dialog" onclick={() => (asking = true)} />
<Dialog bind:open={asking} alert title="Remove from history?" message="Your place in the film is kept.">
  {#snippet actions()}
    <Button label="Cancel" onclick={() => (asking = false)} />
    <Button tinted danger label="Remove" onclick={remove} />
  {/snippet}
</Dialog>
```

- The title asks or names it, the `message` says what happens then. The buttons say what they do, never Yes or OK.
- `actions` stand along the foot and share the width. First the way back, last the one it is about, `tinted`. They are the glass button, like every action in the pill and Caption.
- Lines to fill in are `Cells` with `material="fill"`. With `onsend` the whole dialog is one form, so the last button only needs `submit`.
- `busy` while it is being done: it then cannot be sent away. Say the same to the button and the `Cells`.
- What is only in it now and then, like what a search found, goes in a [Swap](Swap.md), and the dialog grows for it.
- What is in it scrolls when there is more than fits. The title and the buttons stay.
- Escape, a press beside it and the close button all send it away, which is the same as the way back. The keyboard then stands where it was, also when a menu opened it.
- The keyboard starts on the first thing in it, or else on the first button along the foot, so Enter never does what cannot be undone.
- A dialog can open another. The one under it waits, out of reach.
- `onclose` comes when it is out of sight, so what it was about can be forgotten there without the words changing while it goes.
- Do not write it down inside a menu: the menu goes, and the dialog with it. Put it beside the button that has the menu.

It comes a little way up on push, and goes back the same way. Its corners, the buttons and the lines in it are worked out by `Surface`, like everywhere.

```svelte
<Dialog bind:open={planning} title="Plan a party" onsend={plan} busy={sending}>
  <Cells material="fill" disabled={sending}>
    <Cell icon="calendar" label="Date"><Field kind="date" name="day" required /></Cell>
  </Cells>
  {#snippet actions()}<Button tinted submit label="Plan it" busy={sending} />{/snippet}
</Dialog>
```
