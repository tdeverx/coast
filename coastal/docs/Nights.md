# Nights

<!-- options: written by `bun run docs`, from the piece itself -->

A few evenings beside each other, each as high as there is room. What is planned becomes the evening. Where they would be too narrow they lie under each other, as the rows of a side do: the words on plain ground, and the picture coming in from the end.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `days` | `ChartDay[]` | required |  |
| `on` | `number` |  |  |
| `over` | `number` |  | Something is held over this one. |
| `ready` | `boolean` | `false` | Something is in someone's hand, so every evening offers itself. |

<!-- /options -->


## Use

A week, to look at or to plan. What is planned becomes the evening. Where they would get too narrow they lie under each other. It is optional, so it comes from `coastal/charts`.

```svelte
<Nights days={week} {over} ready={!!picked} />
```

- `ready` is for while something is in someone's hand: every evening that can take it offers itself. That comes from a [Tray](Tray.md).
