# Real recommendation rows on independent viewers

Use the [frozen benchmark](../2026-12-30-taste-viewers) from `0197836b`. [Results per viewer](row-stages.csv) cover each of 24 development and 24 validation viewers, both feedback arms, movies, shows, the cold book control, six cohorts and pooled comparisons. Names such as `five-1` identify different people in the two panels. A viewer's screen results pool both arms. Each stage uses the same targets. We saved the predictions once for reuse.

| Panel and stage | Stored rank on common titles | Screen card rank | Gate | Personal lift, stars | nDCG at 20 | Fives in first 20 | Fives at 80 | Weak at 80 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Development, original | 72.41% | 66.64% | 52.27% | .32539 | 49.640 | 1,182 | 3,085 | 3,086 |
| Shared | 73.20% | 66.64% | 84.94% | .32407 | 49.684 | 1,194 | 3,085 | 3,086 |
| Trained | | 67.50% | 83.70% | .34216 | 50.349 | 1,222 | 2,827 | 2,596 |
| Weighted | | 67.50% | 83.70% | .35905 | 50.705 | 1,232 | 2,827 | 2,596 |
| Validation, original | 73.22% | 67.05% | 57.79% | .32797 | 55.973 | 1,484 | 4,158 | 3,010 |
| Shared | 74.10% | 67.05% | 94.62% | .32680 | 56.090 | 1,487 | 4,158 | 3,010 |
| Trained | | 67.86% | 92.75% | .33653 | 56.629 | 1,518 | 3,901 | 2,563 |
| Weighted | | 67.86% | 92.75% | .35551 | 57.114 | 1,557 | 3,901 | 2,563 |

Original is `e9ba7d9a`, shared is `1ea3a6f7`, trained is `eedf1395`. Each row in the CSV compares with the preceding stage except for the alternative named `afterConfidence`, which compares with trained. For stored ranking, common coverage changes with the pair of models. Use the paired columns in the CSV when comparing subsequent stages. The first 20 are actual hydrated results from 288 screen lists per panel. A title can appear on more than one list. The threshold counts use 6,370 and 8,296 five-star test observations out of 57,600 per panel. They count the displayed card.

The old four-viewer comparison isolated the stored match. In that sample, all 25 films and 34 shows falling below 80 already scored below 80 on their cards. Median stored five-star scores moved from 86 to 80 and 84 to 79. The previous estimates also put 29 additional weak titles above the cutoff. On the new panels shared matches increased the number of five-star appearances but slightly reduced personal lift. The gate only controls one way to qualify. Provider suggestions and overlapping traits can admit titles independently.

Training improved ranking on both panels, with clear deterioration for development viewer `exception-1` (74.02% to 72.94%, paired change −2.03 to −0.20 points). Five-star coverage at 80 also fell by 4.05 and 3.10 points. These are open problems at this stage.

## Ranking idea

The positive part of the scale can be compressed. Use a percentile among the eligible positive candidates for the same medium and query. Keep the existing bonus as the minimum, so ties, singletons and equally strong candidates do not lose their entire bonus. Apply confidence to the result. A lower-confidence score cannot get the whole 30 points just by being first. Negative matches, missing scores, stale rows, provider position and exclusions keep their former treatment.

In development, ranking after multiplying by confidence improved pooled lift to .36682 and placed 1,258 five-star titles, but genre rows fell from .16974 to .16408 lift and from 387 to 380 fives. We rejected that option before validation. Applying confidence after ranking improved all three kinds of row on development. We checked that choice once on validation.

| Rows | Development lift | Validation lift | Development fives | Validation fives |
| --- | ---: | ---: | ---: | ---: |
| Feed | .54415 → .55824 | .58564 → .59680 | 455 → 461 | 595 → 613 |
| Genre | .16974 → .18407 | .14305 → .16055 | 387 → 388 | 458 → 463 |
| Related | .31258 → .33485 | .28091 → .30918 | 380 → 383 | 465 → 481 |

Individual lists still move. Five development viewers and eight validation viewers lost some lift. The largest losses averaged .0142 and .0077 stars. The largest individual nDCG declines were .36 and .37 percentage points. All individual card rankings were unchanged.

On local PostgreSQL 19, a cold refresh at `eedf1395` with 264 ratings published matches for 10,800 of 10,800 unseen titles in 1,399 ms, committing 10,813 total rows including refusals. This timing excludes fixture creation and later list reads. One local run gives scale only.
