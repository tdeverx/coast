# Timeline

<!-- options: written by `bun run docs`, from the piece itself -->

What happened, on one line that runs down to now. It opens at now, or where you last looked when something is new since. Every row is a `Note`, the same one a toast says. What still needs an answer stands under now until it has one.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `moments` | `Moment[]` | required | In any order. Each is a note, when it happened, and whether it still waits for an answer. |
| `now` | `number` | required | The time, in milliseconds. The app keeps the clock. |
| `looked` | `number` | required | When someone last saw all of it. It moves up to now by itself once now has been in sight. |
| `shown` | `boolean` | `true` | Whether it can be seen. Each time it opens it goes back to its place. |
| `ahead` | `number` | `$bindable()` | What is further down and out of sight, for a button that goes there: how many are new, or 0 for now itself. |
| `onearlier` | `() => void` |  | Someone came near the oldest of what is here: the moment to fetch what is older. What it adds comes in above, and they stay where they are. |

<!-- /options -->

## Use

The history of everything the app told someone, in a `Side` or anything else that scrolls. It takes the same `NoteContent` as the toasts, so there is no second kind of row.

```svelte
{#snippet told(here: boolean)}<Timeline bind:this={feed} label="Activity" {moments} {now} bind:looked bind:ahead shown={here} />{/snippet}

<Side label="Your hub" open={hub} page={{ id: 'activity', title: 'Activity', href, content: told }} footed={ahead !== undefined}>
  {#snippet foot()}<Button icon="down" label={ahead ? `${ahead} new` : 'Now'} onclick={() => feed?.forward()} />{/snippet}
  …
</Side>
```

A `Moment` is a `note`, `at` when it happened, and `waits` while it needs an answer. With `quiet` it has no glass of its own and is one line of text beside its time, for what is only good to know. A note that is `big` is two rows high, on its picture, as in [Rows](Rows.md).

Time runs down. Nothing new since `looked`: it opens at now, at the very end, with the past above it. Something new: it opens at a line that says when you last looked, and from there down to now the line is lit. Once now has been in sight, `looked` moves up to now, and the app saves it. The line itself stays where it was until the next time it opens.

What waits stands under now however old it is, so it is never lost in the past. Answered, it says so in place, and takes its place in the past the next time it opens.

`ahead` says what is out of sight further down, for one button at the foot: a number for what is new, 0 for now, and nothing when now can be seen. `forward()` goes there. While now is in sight the list stays with it when something comes in. Someone who scrolled away is left where they are.

`onearlier` is called when someone comes within a view of the oldest row, so the app can fetch what is older. It may be called more than once, so the app ignores it while it is fetching. What comes in above leaves them where they are.

`since(moments, looked)` counts what is new, for a number on whatever opens this. What waits is not in it, so add those.

It is a `Lazy`, so a history of years costs as much as a day's.
