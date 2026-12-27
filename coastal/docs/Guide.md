# Guide

<!-- options: written by `bun run docs`, from the piece itself -->

What is on tonight, as a guide: a line for each network, everything as long as it takes, and now as a line through each.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `channels` | `Channel[]` | required |  |
| `start` | `number` | required | When it begins, in minutes since midnight. |
| `now` | `number` |  |  |
| `says` | `(minutes: number) => string` | required | The time as the app writes it. |
| `children` | `Snippet<[one: Shown, picture: Snippet]>` | required | The `Card` for one of them. It takes this as its `picture`. |

<!-- /options -->

# Guide

<!-- options -->

## Use

Approved. The one thing in a [Section](Section.md), which scrolls it.

```svelte
<Section title="On tonight"><Guide {channels} start={1140} now={1222} says={clock}>{#snippet children(one, picture)}<Card shape="wide" name={one.name} {picture} onclick={open} />{/snippet}</Guide></Section>
```

- Its cards have no `caption`: the name stands under each, as wide as it is long.
- A line can also be an evening of a week, with `name` as its day. Then leave `now` out, since it is only now on one of them. On a phone a week is a row of wide `Card`s that say their own day and hour.
