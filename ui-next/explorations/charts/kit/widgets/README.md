# Small pieces

For a dash, a sidebar or a card. Each fills its parent, brings no plate, padding or title,
takes plain values, and picks its shape from the space it gets. Motion comes from the page
(`--move`, `--step`). Import `../chart.css` once on the page.

| Piece | Give it | Sizes |
| --- | --- | --- |
| `WeekColumns` | `values`, `labels`, `total`, `note`, `art` or `parts` + `colours` | small, wide, large |
| `Goal` | `value` from 0 to 1, `big`, `note`, `art`, `marks` | all |
| `Trend` | `values`, `big`, `note` | small, wide, large |
| `DayClock` | `values` (24), `big`, `note` | small, tall, large |
| `YearTiles` | `values`, `big`, `note` | small, wide, large |
| `Mix` | `parts` with `name`, `value`, `colour` | all |
| `Match` | `a`, `b` (faces), `value` from 0 to 1, `big`, `note` | all |

## Instruments and badges

`Instrument` puts anything round on the dash. Small shows only the object, wide sets the
number beside it, tall and large put it underneath. Pass the object as the child:

```svelte
<Instrument big="10:46 PM" note="3 episodes before bed"><Gauge … /></Instrument>
```

Works with `../Gauge`, `../Record` (pass `arm={false}`), `../Rings` and `../Badge`.
What is inside is inert, so the widget keeps its own press and drag.

`../Badge` is the award itself: `art`, `shape` (`round` finished, `soft` went back to,
`hex` across media, `scallop` out exploring), `progress` 0 to 1, `count` for repeats, `turn`
to spin in when it is earned, `held` to pick it up and turn it over with a `back` snippet.

Calendar: MonthPiece (small, wide, large), DayPiece (small, wide, tall), WeekPiece (wide, large) and Agenda (tall, large). They take `days` ({ date, entries }) and `today`; the shape is in ../calendar/days.ts.

Not everything sits on a plate. Drop the background when the piece is already an object, and hide the title:

- No background: Gauge, Record, Rings and Badge through Instrument (small, large), DayPiece (small, tall), Match (small).
- A round plate: DayClock (small, large) and Goal as a plain ring (small).
- Everything else, and every wide size, keeps the plate, because it is text or small marks.

`tile(..., 'loose' | 'round')` in coast/Widgets.svelte shows how. Text without a plate needs its shadow. The big charts do the same with `plain` on Frame.
