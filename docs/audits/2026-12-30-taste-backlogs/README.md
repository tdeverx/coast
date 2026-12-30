# Falling behind on one show or on nearly everything

A viewer following ten series has missed two new episodes. If the other nine series are current, the delay gets its usual weight. If seven of those nine are late and this viewer normally falls behind on a quarter of the slate, it gets about 47% of its usual weight. A wider slowdown can weaken a negative inference. It never earns a positive rating.

The [protocol](design.md) compares the same window, the previous window and a simulated report of missing tracking. We passed 38,400 invented series histories through [Coast's PostgreSQL backlog query](../../../src/lib/recommendations/watch-habits.server.ts). The split kept 15,360 for forecasting. Four extra controls per window tested hiatuses, delayed local availability, specials and missing earlier timestamps. The exercise supplies known opportunities. It cannot infer an actual life event, or prove that a real viewer still likes a series.

| Ordered pairs for each outcome | Development, raw → concurrent | Validation, raw → concurrent | Validation Brier error, raw → concurrent |
| --- | ---: | ---: | ---: |
| Four stars or better | 76.58 → 77.55% | 77.22 → 78.38% | .16961 → .16687 |
| Five stars | 80.52 → 81.84% | 81.14 → 81.60% | .05425 → .05423 |
| At most 2½ stars | 79.01 → 80.13% | 78.68 → 80.14% | .15850 → .15308 |
| Start the next release soon | 76.94 → 74.00% | 76.35 → 73.15% | .19609 → .20988 |
| Continue later | 78.14 → 78.88% | 78.57 → 78.98% | .18299 → .18059 |
| Intentionally return | 80.43 → 80.86% | 81.88 → 82.64% | .11071 → .10984 |

## What the averages conceal

For continuation, positive outcomes estimated below half fell from 886 to 765 and 1,023 to 821. For enjoyment, that count **rose from 1,323 to 1,343** on development and fell from 1,355 to 1,300 on validation. Five-star outcomes were rare enough that most had estimates below half across every comparison. A single probability cutoff would miss nearly all of them.

Twenty and 22 of 24 viewers improved on enjoyment. Only two of 24 improved on immediate starts in each panel. Widespread delays are informative about what the person may do soon and a weaker clue about enduring taste. The previous-window control failed to match the concurrent measure. A simulated warning about missing tracking helped enjoyment ordering slightly but worsened error within the validation outage group from .19737 to .19943.

See [each viewer and each scenario](backlogs.csv). The classifier gets an earlier opinion and the specified interruption measurement. The grader knows which scenarios contain a weaker group of titles, a disruption or an outage. It never tells the classifier the cause. This is an isolated study. Real ingestion would need dependable coverage, independent title families and as-of observation windows, including a way to leave out the entire target family before building the peer count. No change to production weights or visible scores.

## Reproduction

Use the pinned Bun, Python 3 and a disposable local PostgreSQL 19 instance. Set `TEST_DATABASE_URL` to the local instance and `out` to an empty temporary directory. The script creates and drops its own test database.

```sh
d=docs/audits/2026-12-30-taste-backlogs
for panel in development validation
do
  bun "$d/backlogs.ts" "$panel" "$out/$panel.json"
done
python3 "$d/backlogs.py" "$out/development.json" "$out/validation.json" > "$out/backlogs.csv"
```
