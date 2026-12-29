# Pill

<!-- options: written by `bun run docs`, from the piece itself -->

The living corner at the top right. At rest it is one button, as big as what is in it. When there is something to say it turns into that, and back again: one piece of glass that grows and shrinks, always with the same corner. Something that is still going on steps out into a circle beside it while there is news, and then goes back. When there is more news at once, the rest splits off below. Whatever belongs to it is glass of its own, and flows back in when it is done.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `notes` | `NoteContent[]` | `[]` | Everything there is to say, the newest first. Up to three at once, one below the other. |
| `activity` | `NoteContent` |  | What is going on while it is at rest, like a party. Show it in `children` too. A note that counts down or is on its way is one by itself. |
| `onleave` | `(note: NoteContent, sent: boolean) => void` |  | This one has been said, or was sent away by hand, and then `sent` is true. Take it out of `notes`. |
| `you` | `Pick<ComponentProps<typeof Avatar>, 'name' \| 'art' \| 'status'>` |  | Whose it is, first in it at rest. When it opens a side, this picture goes over into the header there, and comes back when that closes. |
| `label` | `string` | required | What the button does, for a screen reader. |
| `pressed` | `boolean` |  | Whether the side it opens is open. With `you` nothing of it stays then: it flows into what is `beside` it, which takes its place. Without, it stays, to close it again. |
| `onclick` | `(event: MouseEvent) => void` | required |  |
| `shown` | `boolean` | `true` | Lets it step aside, like when a film hides its controls. |
| `upright` | `boolean` | `false` | Stands upright at rest, with what is in it below each other, on top of a `Rail`. In a `Player` it lies down. Lay out `children` the same way: they hear it. |
| `foot` | `boolean` |  | Stands at the foot of what holds it, like the one of `last` in a `Rail`, and grows up from there: the rest of the news splits off above. Everything else about it is the same. |
| `width` | `number` | `$bindable(0)` | How wide it is at rest, in px, to pass on to the `Dock` along the top as `leave`. |
| `reach` | `number` | `$bindable(0)` | How wide it is together with what is `beside` it, in px, for what stands left of both. |
| `over` | `boolean` | `$bindable(false)` | On a small screen, saying something takes the whole width: let what else is up there step aside. |
| `beside` | `Snippet<[joined: boolean \| number]>` |  | What pulls away from it to its left: glass surfaces like the buttons of the side it opens. Hand each what this gets as `connected`. |
| `children` | `Snippet<[upright: boolean]>` |  | What else is in it at rest, only to look at: the pill itself is the button. |

<!-- /options -->

## Use

Once, in the pill layer. It is the button of the side, and it turns into everything small the app has to say.

```svelte
{#snippet pill()}
  <Pill notes={notes} activity={party} onleave={remove} label="Your hub" you={{ name, art, status }} pressed={hub} onclick={open} bind:width={room} bind:over>
    {#snippet beside(connected)}<Surface material="glass" shape="circle" label="Settings" {connected} onclick={settings}><Icon name="layers" /></Surface>{/snippet}
    {#if count}<Badge {count} />{/if}
  </Pill>
{/snippet}
```

- It says the same `NoteContent` as a `Caption`, both lines at once. Pressing it does what the note opens, or else opens the side.
- One corner for every size, `shape="pill"` of `Surface`: a capsule while it is up to a row high, and the same corner still when a note needs more.
- The circle beside it is only ever for an activity: something still going on, like a party or a download. While there is no news the activity is in the pill itself. News takes its place and the activity steps out into the circle, and when the news has been said it goes back in. Pressing the circle brings it back at once, and the news moves below.
- What counts as an activity: `activity`, for what the pill shows at rest, and every note with `left` or `done`. If there are several, the one that runs out first has the circle and the others are said like news.
- News that comes at once splits off below, up to three with the pill. The oldest is on top, so nothing changes places when another one comes. When one leaves, those under it move up and the last one flows in. Beyond three the last one says how many more wait.
- On a small screen the note takes the whole width and the circle stands below everything. Pass `over` on to the `Dock` along the top as `shown={!over}`.
- Bind `width` to reserve room for the resting pill in [Dock](Dock.md). When a badge appears or leaves, the pill measures its new contents before the bar lays out the search. A note still keeps the resting width for the bar.
- It changes size on the spring of glass that splits and joins, and bounces by the same rule ([Group](Group.md)). What it says stretches with it on the way.
- It holds still under a pointer or the keyboard, and while the tab is out of sight. Escape or a pull up sends the top one away.
- With `you`, there is no pill while `pressed`. It flows into what is `beside` it, which moves up into its place, and your picture goes over into the [Switcher](Switcher.md) in the header of the side: one picture, one movement, on the spring of the side. Closing plays the same way back. What there is to say waits until the picture is home, so what cannot wait goes to a [Caption](Caption.md). So the pill only opens the side, and the [Side](Side.md) knows how to close. Without `you` the pill stays where it is and closes what it opened.
- `upright` stands it on its end at rest: your picture, and below it how much is new, or who is with you. That is for on top of a [Rail](Rail.md), so both are one column. A note still grows out of it to the left, and it stands up again when that has been said. `children` gets it too, to lay out what is in it the same way. In a small [Player](Player.md) there is no height for it, so there it lies down.
- `foot` is for one that stands at the bottom, as a [Rail](Rail.md) does with its `last`. It is held at its foot, so it grows up and to the left, and further news splits off above, the oldest nearest to the pill. How it says things, for how long, and how they are sent away is the same.
- In a [Player](Player.md) it stands in that one's corner and is less round by the gap between them. Nothing else about it changes.
- At rest it shows who you are (`you`), with your status on the picture, and how much is new. Your picture always stands there, also beside an invite, as near to the edge as the picture in a [Player](Player.md) is to its own. Say both in `label` too.
- `beside` is for what belongs to the pill, like the buttons of the side. Everything in it is in the pill's own `Group`, so it only needs what the snippet gets as `connected`: that is a number while a finger pushes the side away.
