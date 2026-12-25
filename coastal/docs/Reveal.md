# Reveal

<!-- options: written by `bun run docs`, from the piece itself -->

A run of parts, like the episodes of a series, cut out of one picture. It comes to light part by part as you get on, and is whole at the end.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `groups` | `number[]` | required | How many parts each row has, like the seasons. |
| `art` | `string` | required |  |
| `done` | `number` | required | How many are behind you. The next one has a line round it. |
| `on` | `number` |  |  |

<!-- /options -->


## Use

How far along someone is: episodes, chapters, levels. Every part done is a piece of the picture, and the next one has a line round it. It is optional, so it comes from `coastal/charts`.

```svelte
<Reveal groups={[8, 10, 10]} art={series.wide} done={23} on={episode} />
```

- It stays one picture however many parts there are, so use the wide one.
