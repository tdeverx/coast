# Guide

<!-- options: written by `bun run docs`, from the piece itself -->

What is on tonight, as a guide: a line for each network, everything as long as it takes, and now as a line through each. Or `whole`: the same from edge to edge of the screen, and it scrolls both ways by itself. The channels then stay at the left and the hours at the top. With `uncut` it never cuts a picture.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `channels` | `Channel[]` | required |  |
| `start` | `number` | required | When it begins, in minutes since midnight. |
| `now` | `number` |  |  |
| `says` | `(minutes: number) => string` | required | The time as the app writes it. |
| `step` | `number` | `60` | How many minutes are between the times it writes. Each step is as wide, so a shorter one gives everything more room. |
| `whole` | `boolean` | `false` | Fills the screen and scrolls both ways by itself, under whatever floats over the page. What is on tomorrow goes on counting, so its `at` is over a day. It opens at `now`. |
| `uncut` | `'over' \| 'beside' \| 'upright' \| 'open' \| 'folds'` |  | With `whole`: every picture is there whole, and that is half an hour. What is on for longer goes on in its colours, and its picture goes along with the clock for as long as it is on. Its words stand on it. The name of a line is `over` it or `beside` it. `upright` has the lines side by side, and the time goes down. With `open` one line is, and the others are low until they are pointed at. `folds` is that with the names over the lines. |
| `waits` | `(one: Shown) => string` |  | With `uncut`: says when something begins, where nothing is on before it. Its name stands there, so a line is never just empty. |
| `onat` | `(from: number, to: number) => void` |  | With `whole`: hears which minute stands beside the channels, and which at the other end. |
| `onopen` | `(href: string) => void` |  | Goes where the name of a line leads, in place of the browser. |
| `children` | `Snippet<[one: Shown, picture: Snippet]>` | required | The `Card` for one of them. It takes this as its `picture`. |

<!-- /options -->

## Use

Approved. The one thing in a [Section](Section.md), which scrolls it.

```svelte
<Section title="On tonight"><Guide {channels} start={1140} now={1222} says={clock}>{#snippet children(one, picture)}<Card shape="wide" name={one.name} {picture} onclick={open} />{/snippet}</Guide></Section>
```

- Its cards have no `caption`: the name stands under each, as wide as it is long.
- A network has `art` and `href`: its name is cut out of something it shows and leads to its page, as a name in the title of a `Section` does. `onopen` is for an app that goes there by itself.
- A line can also be an evening of a week, with `name` as its day. Then leave `now` out, since it is only now on one of them. On a phone a week is a row of wide `Card`s that say their own day and hour.
- Where a lot is on for half an hour, `step={30}` writes a time every half hour and gives everything twice the width.
- With `whole` it is a page of its own, the `hero` of a [Page](Page.md) without anything under it. It looks the same, opens at `now`, and `show(minutes)` goes anywhere else. Only what is near the screen is drawn, so a week of many channels is no problem.
- `uncut` is a concept, not approved yet: four looks in which every picture is whole, only with `whole`. Its words are part of it, so its cards have no `caption` there either.
