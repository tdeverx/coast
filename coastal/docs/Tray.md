# Tray

<!-- options: written by `bun run docs`, from the piece itself -->

Covers that wait for a day. Drag one onto any day in sight, or press it and then the day.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `things` | `ChartThing[]` | required |  |
| `picked` | `string` | `$bindable()` | The one in someone's hand. |
| `over` | `number` | `$bindable()` | The day it is held over, for the chart that shows that day. |
| `label` | `string` | required | For a screen reader. |
| `ondrop` | `(id: string, day: number) => void` | required | It was let go over a day. |

<!-- /options -->


## Use

Under a [Month](Month.md) or [Nights](Nights.md). Drag a cover onto a day, or press it and then the day, which also works with a keyboard. It is optional, so it comes from `coastal/charts`.

```svelte
<Tray label="Later" things={later} bind:picked bind:over ondrop={plan} />
```

- Hand `over` to the calendar, so it shows which day that would be.
- Let go anywhere else and it goes back to its place.
