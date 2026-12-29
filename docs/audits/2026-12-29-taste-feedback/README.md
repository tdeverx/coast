# Replaying fictional viewers through the background job and cards

The [paired evaluator](../2026-11-23-taste-v2/evaluate.py) counts unequal-star pairs within one viewer and one held-out fold. A tie gets half credit. Compare movies and shows separately. The primary check is a decrease in either medium. The original protected comparisons are four or higher against three or lower, five against 3½, and coverage. Counts of weak and five-star titles at 80 are separate diagnostics.

The panel generates 320 titles per medium. Each of four viewers rates 192, with 48 two-title families and 96 singletons. Five separate fits withhold all activity for a family at once. Every fit runs twice, once without feedback and once with four statements and refusals on a separate set of unrated titles. The preferences vary by viewer. Genre, theme, maker, creator, an unobserved trait and noise affect ratings. Feedback is generated from preferences before any test scores are read. There are no audience averages or friends.

Run the same copy of `panel.ts` from the root of each checkout with the project's Bun and a local PostgreSQL 19 `TEST_DATABASE_URL` able to create disposable databases. The script uses the connection only to create and drop its own database. Use a new output prefix per checkout, outside the repository.

```sh
audit=docs/audits/2026-12-29-taste-feedback
# Run this from the checkout you want to measure, pointing to the same panel file each time.
bun "$panel" "$prefix"
# From the checkout containing this audit, compare saved row predictions or served cards.
python3 "$audit/compare.py" "$before" row "$rows" row
python3 "$audit/compare.py" "$before" overlay "$rows" overlay
python3 "$audit/compare.py" "$rows" cardFeedback "$trained" cardFeedback
# Check the original graded replay on a fixed synthetic capture without feedback.
prior=docs/audits/2026-11-23-taste-v2
COAST_TASTE_REPLAY_STAGE=calibrated bun "$prior/replay.ts" graded "$before-capture.json" "$before-dates.json" "$prefix-control.json"
python3 "$prior/evaluate.py" "$prefix-control.json" --candidate calibrated
```

`row` and `rowFeedback` are the stored taste component without other ranking factors. `card` and `cardFeedback` are actual card matches. `overlay` is the older, separate adjustment for statements applied to the stored match. Use it only to compare the first two stages. A comparison against a different publication, or a read after a metadata change, need not give the same result.

The graded control uses one viewer, including sparse, action-only and daily folds. It predates explicit feedback and does not execute the published card corrections. The database panel measures those paths. Neither experiment predicts how any individual account will perform.
