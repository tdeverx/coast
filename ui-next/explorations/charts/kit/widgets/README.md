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
