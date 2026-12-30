# Separate the questions, keep a shared rating fit

The [matched study](design.md) used 24 fictional viewers per panel, with 600 movies and 600 shows per viewer. Learning the entire star scale together ordered titles better for each of the three questions on both panels. Separate fits also had higher mean squared probability error (Brier error) in all six comparisons. A short history might contain only one five-star title. The four-star and lower ratings still help a shared fit distinguish what that person enjoys.

| Outcome | Panel | Shared → separate ordering | Brier error | Missed at ½ | False positives at ½ |
| --- | --- | ---: | ---: | ---: | ---: |
| Four stars or more | Development | 66.92 → 64.42% | .24333 → .24845 | 5,318 → 5,043 | 4,821 → 5,154 |
| | Validation | 67.81 → 65.46% | .26160 → .26406 | 4,605 → 4,640 | 6,709 → 6,530 |
| Five stars | Development | 66.85 → 64.55% | .09769 → .09854 | 2,995 → 2,859 | 87 → 269 |
| | Validation | 66.07 → 62.42% | .13162 → .13519 | 3,598 → 3,475 | 1,114 → 1,378 |
| At most 2½ stars | Development | 66.79 → 63.73% | .19366 → .19656 | 5,247 → 5,100 | 2,566 → 2,738 |
| | Validation | 71.35 → 69.10% | .16922 → .17079 | 5,199 → 4,924 | 1,770 → 1,957 |

The cutoff here is a probability of one half. Coast's 50 means a neutral fit. A good recommendation can have a small chance of earning the full five stars. Most five-star outcomes would be missed by this probability cutoff. Setting a new cutoff from these results would require another independent panel.

The [viewer results](viewers.csv) include the expected star utility as a reference ordering (`v1Rank`, reversed for dislike). `rate` predicts the viewer's past event frequency in the medium. `pooled` uses the corresponding threshold of the full ordinal fit. `split` trains a separate model for that outcome. A viewer with no examples on one side of the threshold receives a constant event estimate, so the ordering can differ from expected utility. Starts, later continuation and deliberate returns are additional [behavioural questions](../2026-12-30-taste-backlogs).

## Three changes tested on the actual scorer

Each version started independently from the scoring code in `8a7d271b`. Each used the [fixed development comparison](../2026-12-30-taste-viewers), including the real publication, actual rows, statements and feedback. The results below count both arms. There were 21,530 ratings of four or more, 6,370 fives and 55,604 scored titles out of 57,600. Coverage held throughout.

| Candidate | Ordering | 4+ below 50 | Fives below 50 | Fives at 80 | Weak at 80 | Personal lift | nDCG at 20 | Fives in rows | Clear declines |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Existing | 67.74% | 2,012 | 330 | 2,904 | 2,591 | .37425 | 51.253 | 1,262 | — |
| Separate like comparison | 67.82% | 2,035 | 326 | 3,094 | 2,563 | .37925 | 51.456 | 1,286 | 1 |
| Separate favourite comparison | 67.68% | 2,011 | 330 | 2,973 | 2,576 | .37315 | 51.273 | 1,261 | 6 |
| Spread each refusal across possible causes | 67.59% | 1,810 | 294 | 3,003 | 2,717 | .37155 | 51.224 | 1,263 | 6 |

1. **Liked.** Enable the existing contrast fit in the balanced scorer, with four or more stars against three or fewer. The gain overall hid a drop from 74.41 to 73.83% for `exception-1`. Its paired interval was −0.84 to −0.30 percentage points. More actual likes fell below 50.
2. **Five.** Compare fives against other direct ratings with at least eight on each side. Keep the positive part of the existing 30% contrast shift. All four viewers with a strong exception lost ground.
3. **Apportion.** Divide the weak label's one-fifth weight equally among the distinct feature dimensions of a refused title for trait averages. Leave the title's own weight in the ordinal fit alone. This avoided 202 low predictions for liked titles but lost ordering, personal lift and discounted gain. Six viewers lost clearly, including two with only five ratings.

See [per-viewer comparisons](../2026-12-30-taste-results/heads.csv). Each candidate failed the development rules. The held-out production panel was left untouched for these three changes. That reaches the agreed stopping point. None of the three changes is in the app.

## Reproduce the matched study

From the repository root, point `out` at an empty temporary directory. Keep the two generated input files outside the repository. Run the validation step only after fixing the study design.

```sh
d=docs/audits/2026-12-30-taste-outcomes
bun "$d/replay.ts" development "$out/development.json"
bun "$d/replay.ts" validation "$out/validation.json"
python3 "$d/grade.py" "$out/development.json" "$out/validation.json" > "$out/viewers.csv"
```
