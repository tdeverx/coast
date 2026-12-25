# Year

<!-- options: written by `bun run docs`, from the piece itself -->

Every day of a year as a small square, week by week, brighter the more there was. As much of the year as there is room for, and it ends with the last.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `values` | `number[]` | required | One for each day. |
| `first` | `Date` | required | The day the first of them stands for. |
| `today` | `number` | required | Which of them is today. What comes after has not happened yet. |
| `on` | `number` |  |  |
| `months` | `boolean` | `false` | Their names along the foot. |

<!-- /options -->


## Use

The whole of it at once. A line is a day of the week, a column a week. It is optional, so it comes from `coastal/charts`.

```svelte
<Year {values} first={new Date(2026, 0, 1)} today={356} on={day} />
```

- `months` writes their names along the foot, where there is room.
- In a narrow place it shows as many of the last weeks as fit.
