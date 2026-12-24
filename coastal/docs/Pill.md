# Pill

<!-- options: written by `bun run docs`, from the piece itself -->

The living corner at the top right. At rest it is one button, as big as what is in it. When there is something to say it turns into that, and back again: one piece of glass that grows and shrinks, always with the same corner. Something that is still going on steps out into a circle beside it while there is news, and then goes back. When there is more news at once, the rest splits off below. Whatever belongs to it is glass of its own, and flows back in when it is done.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `notes` | `NoteContent[]` | `[]` | Everything there is to say, the newest first. Up to three at once, one below the other. |
| `activity` | `NoteContent` |  | What is going on while it is at rest, like a party. Show it in `children` too. A note that counts down or is on its way is one by itself. |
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
  <Pill notes={notes} activity={party} onleave={remove} label="Your hub" pressed={hub} onclick={toggle} bind:width={room} bind:over>
    {#snippet beside()}<Surface material="glass" shape="circle" label="Settings" connected={!hub} onclick={settings}><Icon name="layers" /></Surface>{/snippet}
    {#if hub}<Icon name="close" />{:else}<Avatar {name} {art} {status} />{#if count}<Badge {count} />{/if}{/if}
  </Pill>
{/snippet}
```

- It says the same `NoteContent` as a `Caption`, both lines at once. Pressing it does what the note opens, or else opens the side.
- One corner for every size, `shape="pill"` of `Surface`: a capsule while it is up to a row high, and the same corner still when a note needs more.
- The circle beside it is only ever for an activity: something still going on, like a party or a download. While there is no news the activity is in the pill itself. News takes its place and the activity steps out into the circle, and when the news has been said it goes back in. Pressing the circle brings it back at once, and the news moves below.
- What counts as an activity: `activity`, for what the pill shows at rest, and every note with `left` or `done`. If there are several, the one that runs out first has the circle and the others are said like news.
- News that comes at once splits off below, up to three with the pill. The oldest is on top, so nothing changes places when another one comes. When one leaves, those under it move up and the last one flows in. Beyond three the last one says how many more wait.
- On a small screen the note takes the whole width and the circle stands below everything. Pass `over` on to the `Bar` as `shown={!over}`.
- It changes size on the spring of glass that splits and joins, with the same bounce in the direction of travel.
- It holds still under a pointer or the keyboard, and while the tab is out of sight. Escape or a pull up sends the top one away.
- While `pressed` it stays at rest, to close what it opened, and what there is to say waits until then.
- In a [Player](Player.md) it stands in that one's corner and is less round by the gap between them. Nothing else about it changes.
- At rest it shows who you are, with your status on the picture, and how much is new. Say both in `label` too.
- `beside` is for what belongs to the pill, like the buttons of the side. Everything in it is in the pill's own `Group`, so it only needs `connected`.
