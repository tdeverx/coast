# Days

<!-- options: written by `bun run docs`, from the piece itself -->

Time as something to flick. The chosen day stands in the middle, what was runs off to the left and what is coming to the right.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `days` | `ChartDay[]` | required | Without gaps, in order. |
| `at` | `number` | required | The day in the middle, by its `at`. |
| `label` | `string` | required | For a screen reader. |

<!-- /options -->


## Use

A calendar for a day at a time. Drag it, press one, or use the arrow keys. It stops on a day, and `at` says which. It is optional, so it comes from `coastal/charts`.

```svelte
<Days {days} bind:at label="Days" />
```

- What was on that day goes under it, as [Rows](Rows.md).
- Hand it days without gaps, also the ones nothing was on.
