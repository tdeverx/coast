# Bars

<!-- options: written by `bun run docs`, from the piece itself -->

How much there was of something, bar by bar, and each is made of the pictures of what it was. Or all are cut from one picture. A bar that has no picture is in the ink.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `bars` | `Bar[]` | required |  |
| `on` | `number` |  | The one that is chosen. The others step back. |
| `art` | `string` |  | The one picture they are cut from, in place of their own. |
| `most` | `number` |  | What the highest there could be stands for, so it stays put while they change. |

<!-- /options -->


## Use

How much of something, day by day or month by month. Each bar is built from covers, as high as their share. Say what the most could be with `most` when the bars change while someone looks, so they don't all jump. It is optional, so it comes from `coastal/charts`.

```svelte
<Bars {bars} on={day} />
```

- With `art` all of them are cut from one picture, for one thing over time. Days still to come say `ahead` and are quieter.
