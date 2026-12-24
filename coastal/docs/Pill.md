# Pill

<!-- options: written by `bun run docs`, from the piece itself -->

The living corner at the top right. At rest it is one button, as big as what is in it. What there is to say pulls away from it as glass of its own, grows to fit, and flows back in when it is done. So does anything else that belongs to it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `notes` | `NoteContent[]` | `[]` | Everything there is to say, the newest first. One is said, the next waits in a drop beside it. |
| `onleave` | `(note: NoteContent) => void` |  | This one has been said, or was sent away. Take it out of `notes`. |
| `label` | `string` | required | What the button does, for a screen reader. |
| `pressed` | `boolean` |  | Whether what it opens is open. |
| `onclick` | `(event: MouseEvent) => void` | required |  |
| `shown` | `boolean` | `true` | Lets it step aside, like when a film hides its controls. |
| `width` | `number` | `$bindable(0)` | How wide it is at rest, in px, to pass on to the `Bar` as `leave`. |
| `reach` | `number` | `$bindable(0)` | How wide it is together with what is `beside` it, in px, for what stands left of both. |
| `beside` | `Snippet` |  | What pulls away from it to its left: glass surfaces with `connected`, like the buttons of the side it opens. |
| `children` | `Snippet` | required | What is in it at rest. It glides along when that changes size. |

<!-- /options -->

## Use

Once, in the pill layer. It is the button of the side, and everything small the app has to say comes out of it.

```svelte
{#snippet pill()}
  <Pill notes={notes} onleave={remove} label="Your hub" pressed={hub} onclick={toggle} bind:width={room}>
    {#snippet beside()}<Surface material="glass" shape="circle" label="Settings" connected={!hub} onclick={settings}><Icon name="layers" /></Surface>{/snippet}
    <Surface shape="circle" /><Icon name={hub ? 'close' : 'left'} />
  </Pill>
{/snippet}
```

- It says the same `NoteContent` as a `Caption`, both lines at once. One line of controls is a capsule. More than that, like a kind's own content, is a box.
- The next note waits as a drop. Pressing the drop swaps the two.
- Where there is no room on the left, the note comes out below and only counts what waits.
- It holds still under a pointer or the keyboard, and while the tab is out of sight. Escape or a pull up sends it away.
- `beside` is for what belongs to the pill, like the buttons of the side. Everything in it is in the pill's own `Group`, so it only needs `connected`.
