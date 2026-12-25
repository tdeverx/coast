# Month

<!-- options: written by `bun run docs`, from the piece itself -->

A month. A day that was is full of what you had on, one still to come has it waiting inside.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `days` | `ChartDay[]` | required | All of its days. |
| `on` | `number` |  | The chosen day. |
| `over` | `number` |  | Something is held over this one. |
| `names` | `boolean` | `false` | The days of the week along the top. |

<!-- /options -->


## Use

A calendar for a month. A day that was is its picture, one to come has it waiting inside. With enough room it says what it is and who with. It is optional, so it comes from `coastal/charts`.

```svelte
<Month names {days} on={day} over={over} />
```

- Days to come take what is dragged from a [Tray](Tray.md): hand it the same `over`.
- `names` writes the days of the week along the top, for a page. A widget does without.
