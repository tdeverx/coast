# Does learning from private feedback improve the titles Coast ranks first?

The shared row scorer improved ordering from 79.52% to 80.45% on the original four fictional viewers. Training on statements and refusals improved the matches they saw from 78.90% to 80.54%. Those baselines differ because the row comparison measures the stored number without feedback. The training comparison keeps the same feedback on both sides.

## Method

The [database panel](../2026-12-29-taste-feedback/README.md) runs the real publication job and card reader against disposable PostgreSQL 19 databases. Its five folds hide a whole family at once, including its ratings and watches. The [unchanged evaluator](../2026-11-23-taste-v2/evaluate.py) compares unequal ratings within one viewer, medium and fold. It gives a tie half credit. The overall figure counts each eligible pair once. Intervals are the evaluator's 400 family resamples, conditional on these viewers. They describe changes in percentage points.

The original panel helped diagnose a first attempt that gave declarations too much weight. That attempt reduced movie ordering from 78.78% to 78.60% and raised show ordering from 79.01% to 79.12%. It was discarded. In the replacement each statement contributes one prior observation, two when confirmed. Rating errors update the coefficient before calibration. The model learns a separate estimate around neutral when a familiar topic has no matching provider ID. A refusal supplies a weak two-star label with weight 0.2. A direct opinion takes priority.

The 16 additional viewers use new identifiers, catalogues and draws from the same generator. Their results were measured after choosing the replacement. The subsequent fix for aliases with no shared IDs left every prediction on all five panels identical. The examples are synthetic. A viewer's real accuracy can differ.

## Ranking and fixed thresholds

| Comparison | Unequal stars | ≥4 vs ≤3 | 5 vs 3½ | Change, 95% interval | ≤3 at 80+ | Five at 80+ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stored rows, movies | 79.64 → 80.14% | 89.70 → 90.22% | 90.76 → 90.76% | −0.03 to +1.02 | 24 → 5 / 335 | 88 → 63 / 113 |
| Stored rows, shows | 79.40 → 80.77% | 90.75 → 91.86% | 83.08 → 84.67% | +0.36 to +2.15 | 15 → 5 / 337 | 83 → 49 / 105 |
| Stored rows, overall | 79.52 → 80.45% | 90.23 → 91.05% | 87.02 → 87.79% | +0.41 to +1.50 | 39 → 10 / 672 | 171 → 112 / 218 |
| Training, movies | 78.78 → 80.45% | 89.69 → 90.85% | 90.33 → 91.91% | +0.58 to +2.91 | 9 → 6 / 335 | 69 → 74 / 113 |
| Training, shows | 79.01 → 80.63% | 90.88 → 92.07% | 84.74 → 84.97% | +0.35 to +2.83 | 5 → 6 / 337 | 57 → 69 / 105 |
| Training, overall | 78.90 → 80.54% | 90.29 → 91.47% | 87.61 → 88.53% | +0.84 to +2.47 | 14 → 12 / 672 | 126 → 143 / 218 |
| Additional movies | 78.34 → 80.24% | 89.02 → 90.52% | 87.30 → 88.26% | +1.40 to +2.40 | 39 → 31 / 1,369 | 304 → 300 / 453 |
| Additional shows | 79.00 → 80.96% | 89.25 → 90.74% | 88.27 → 89.80% | +1.40 to +2.49 | 50 → 40 / 1,397 | 317 → 314 / 472 |
| Additional overall | 78.67 → 80.59% | 89.14 → 90.63% | 87.77 → 89.00% | +1.56 to +2.28 | 89 → 71 / 2,766 | 621 → 614 / 925 |

The original 1,536 predictions yielded 25,875 unequal pairs. The additional 6,144 yielded 102,795. Coverage was complete. Every stored match agreed with its card after training. Cards without feedback were unchanged. The original graded control also matched across all 32 panels. Holding the old statement adjustment fixed, row ordering went from 78.43% to 78.90%. Separate provider, genre and variety signals still affect the order on a page.

On the additional viewers, 1,165 of 1,886 low ratings (≤2½) fell below 50, down from 1,273. At the same time 72 of 2,417 high ratings (≥4) fell below 50, down from 143. The median match was 65, with the 5th and 95th percentiles at 28 and 88. Ordering and fixed cutoffs measure different effects.

## What does the feedback itself add?

These comparisons reuse the same additional viewers and targets. Only the training history changes. Short histories sample 24 ratings per medium from the training side. Selective histories keep all training ratings of four or higher and a one-in-eight sample of the rest. These extra checks are sensitivity tests, so their pairs do not increase the main sample size.

| History | No feedback | Old adjustment | Trained | Change from no feedback, 95% interval | ≤3 at 80+, old → trained | Five at 80+, old → trained |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Full | 80.48% | 78.67% | 80.59% | −0.15 to +0.37 | 89 → 71 | 621 → 614 |
| Short | 68.57% | 72.30% | 73.47% | +4.16 to +5.63 | 62 → 12 | 391 → 174 |
| Selective | 76.00% | 76.10% | 77.82% | +1.33 to +2.34 | 646 → 512 | 859 → 846 |

The full history already reveals much of the preference that drives both ratings and statements. Its gain over ignoring feedback is inconclusive. With fewer ratings, more favourites miss 80 even as ranking improves. The short comparison uses the 6,143 common predictions and 102,754 pairs. The trained model scored one extra title. The selective comparison has complete coverage. Only shortlisted titles receive a stored score. All 5,863 available short-history scores and 6,082 selective scores agreed with their cards.

## Reproduction

Use the same checkout of the panel generator throughout. Point `TEST_DATABASE_URL` at a disposable local PostgreSQL 19 cluster. Run the preparation below from the checkout containing this record. Set `out` to a new absolute directory outside the repository. Keep these shell variables when switching checkouts.

```sh
audit="$PWD/docs/audits/2026-12-30-taste-training/panels.py"
panel="$PWD/docs/audits/2026-12-29-taste-feedback/panel.ts"
for history in all short selective; do
  python3 "$audit" prepare "$out/$history" --history "$history"
done
```

Run `bun "$panel" "$out/before-panel"` from `e9ba7d9a`. From `1ea3a6f7` set `stage=rows`, then from the training commit set `stage=trained`. Run the following in each of those two checkouts.

```sh
bun "$panel" "$out/$stage-panel"
for history in all short selective; do
  for part in fresh1 fresh2 fresh3 fresh4; do
    bun "$out/$history/$part.ts" "$out/$history/$stage-$part"
  done
done
```

Finally run the comparisons from the checkout with this audit.

```sh
python3 "$audit" compare original "$out/before" row "$out/rows" row
python3 "$audit" compare original "$out/before" overlay "$out/rows" overlay
python3 "$audit" compare original "$out/rows" cardFeedback "$out/trained" cardFeedback
for history in all short selective; do
  for arm in card cardFeedback; do
    python3 "$audit" compare fresh "$out/$history/rows" "$arm" "$out/$history/trained" cardFeedback
  done
  for stage in rows trained; do
    python3 "$audit" describe fresh "$out/$history/$stage" cardFeedback
  done
done
```
