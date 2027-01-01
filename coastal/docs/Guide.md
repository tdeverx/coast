# Guide

<!-- options: written by `bun run docs`, from the piece itself -->

What is on tonight, as a guide: a line for each network, everything as long as it takes, and now as a line through each. Or `whole`: the same from edge to edge of the screen, and it scrolls both ways by itself. There every picture is whole, the names stand over their lines, and the hours stay at the top.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `channels` | `Channel[]` | required |  |
| `start` | `number` | required | When it begins, in minutes since midnight. A day before that one is below nothing. |
| `ends` | `number` |  | When it ends, on the same clock. Without it that is when the last thing does. |
| `now` | `number` |  |  |
| `says` | `(minutes: number) => string` | required | The time as the app writes it. |
| `step` | `number` | `60` | How many minutes are between the times it writes. Each step is as wide, so a shorter one gives everything more room. |
| `whole` | `boolean` | `false` | Fills the screen and scrolls both ways by itself, under whatever floats over the page. What is on tomorrow goes on counting, so its `at` is over a day. It opens at `now`. An hour is one whole wide picture, and what is shorter shows the middle of it. What is on for longer goes on in its colours, and its picture and words go along with the clock for as long as it is on. The name of a line is cut out of the picture that stands at the edge. |
| `waits` | `(one: Shown, from: number) => string \| undefined` |  | With `whole`: says when something begins, where nothing is on before it. Its name stands there, so a line is never just empty. That can be the first of what comes `later`. Or nothing, while nobody knows yet what is on before it. `from` is when the empty stretch begins. |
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
- A line that is no network has an `icon` before its name, like `antenna` for someone's own channel.
- A line can also be an evening of a week, with `name` as its day. Then leave `now` out, since it is only now on one of them. On a phone a week is a row of wide `Card`s that say their own day and hour.
- Where a lot is on for half an hour, `step={30}` writes a time every half hour and gives everything twice the width.
- With `whole` it is a page of its own, the `hero` of a [Page](Page.md) without anything under it. It opens at `now`, and `show(minutes)` goes anywhere else. Only what is near the screen is drawn, so a week of many channels is no problem.
- With `whole` no picture is cut, so its words are part of it and its cards have no `caption` there either. The name of each line is cut out of what stands at the left edge, or of what comes next, and takes on another picture once that has stood there for a moment. So a channel needs no `art` there.
- It goes back as well: a `start` below nothing is a day before today, and `ends` says how far on it goes, so it is as long from the first as it will be and nothing moves while days come in.
- Under the header it runs out as in the mini sidebar, with an [Edge](Edge.md) that is a `sliver`, in every kind of blur someone can choose.
- Where a line has nothing for half an hour or more, `waits` says when the next one begins, or nothing while a day before it is still on its way. An evening without anything is then no empty page.
- Once the hours are over, each line can go on with `later`: whole pictures one after the other, as far apart as an hour, with the day in the `line` of each. Nothing stands at the top there, since each picture says its day. So a page can go by the hour for a day or two and still say what comes next week, also where nobody knows the hour. `waits` then gets the first of those where nothing else is on. However little that is, `show(ends)` puts it at the left edge.
