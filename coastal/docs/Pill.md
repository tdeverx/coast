# Pill

<!-- options: written by `bun run docs`, from the piece itself -->

The living corner at the top right. At rest it is one button, as big as what is in it. When there is something to say it turns into that, and back again: one piece of glass that grows and shrinks, always with the same corner. What else belongs to it pulls away from it as glass of its own, and flows back in when it is done.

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
| `over` | `boolean` | `$bindable(false)` | On a small screen, saying something takes the whole width: let what else is up there step aside. |
| `beside` | `Snippet` |  | What pulls away from it to its left: glass surfaces with `connected`, like the buttons of the side it opens. |
| `children` | `Snippet` | required | What is in it at rest, only to look at: the pill itself is the button. |

<!-- /options -->

## Use

Once, in the pill layer. It is the button of the side, and it turns into everything small the app has to say.

```svelte
{#snippet pill()}
  <Pill notes={notes} onleave={remove} label="Your hub" pressed={hub} onclick={toggle} bind:width={room} bind:over>
    {#snippet beside()}<Surface material="glass" shape="circle" label="Settings" connected={!hub} onclick={settings}><Icon name="layers" /></Surface>{/snippet}
    <Surface shape="circle" /><Icon name={hub ? 'close' : 'left'} />
  </Pill>
{/snippet}
```

- It says the same `NoteContent` as a `Caption`, both lines at once. Pressing it does what the note opens, or else opens the side.
- One corner for every size, `shape="pill"` of `Surface`: a capsule while it is up to a row high, and the same corner still when a note needs more.
- The next note waits as a drop beside it. Pressing the drop swaps the two: it flows into the pill and out again, and meanwhile the two change what they say, all in unison.
- On a small screen it takes the whole width and only counts what waits. Pass `over` on to the `Bar` as `shown={!over}`.
- It changes size on the spring of glass that splits and joins, with the same bounce in the direction of travel.
- It holds still under a pointer or the keyboard, and while the tab is out of sight. Escape or a pull up sends it away.
- While `pressed` it stays at rest, to close what it opened, and what there is to say waits until then.
- In a [Player](Player.md) it stands in that one's corner and is less round by the gap between them. Nothing else about it changes.
- `beside` is for what belongs to the pill, like the buttons of the side. Everything in it is in the pill's own `Group`, so it only needs `connected`.
