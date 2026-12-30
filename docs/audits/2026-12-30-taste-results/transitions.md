# Which likes received a low prediction?

Compare the saved screen predictions before training on feedback (`1ea3a6f7`) with the final scorer in `8a7d271b`. Each pair has the same viewer, title, feedback arm and eventual rating. A low prediction is a card match below 50. An unscored card is unknown. The comparison counts both arms, so the two observations for the same title are related.

| Event | Development 4+ | Validation 4+ | Development fives | Validation fives |
| --- | ---: | ---: | ---: | ---: |
| All rated at this level | 21,530 | 25,882 | 6,370 | 8,296 |
| Below 50 before | 1,724 | 1,846 | 300 | 387 |
| Moved from below 50 to at least 50 | 329 | 239 | 91 | 62 |
| Moved from at least 50 to below 50 | 314 | 113 | 60 | 16 |
| Newly scored and below 50 | 303 | 211 | 61 | 50 |
| Newly scored and at least 50 | 65 | 123 | 23 | 25 |
| Below 50 after | 2,012 | 1,931 | 330 | 391 |
| Still unscored | 704 | 811 | 191 | 254 |

On titles scored by both versions there were 15 and 126 fewer missed likes. All previously scored likes kept a prediction. The increase in the total number below 50 comes from extending coverage. The new predictions deserve particular scrutiny because most newly scored likes landed below 50.

**The shortest histories also regressed on titles already scored.** Among viewers with only five prior ratings, 228 and 52 liked titles crossed down, while only nine and eight crossed up. The same viewers accounted for 259 of 303 and 158 of 211 newly scored likes below 50. This is a real limitation even though the aggregate ranking and first-page results improved. Each comparison includes all changes since the shared scorer. It cannot establish which individual signal caused a particular miss.

The [full transitions](transitions.csv) give all nine combinations by viewer and group. Column names list the earlier state first. The `group/five` rows identify viewers with five previous ratings. The outcome `fiveStars` identifies a held-out five-star rating. See the [three final development comparisons](../2026-12-30-taste-outcomes#three-changes-tested-on-the-actual-scorer) for the trade-off between fewer low predictions and less personal recommendations.

To reproduce, pass two pairs of [saved prediction files](../2026-12-30-taste-viewers) to `python3 transitions.py` in this order, with output directed to a new CSV file.

```sh
python3 transitions.py "$before_development" "$after_development" "$before_validation" "$after_validation" > "$out/transitions.csv"
```
