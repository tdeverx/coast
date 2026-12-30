# Let the ratings teach the exception

On the [fixed panels](../2026-12-30-taste-viewers), a viewer can give the same studio three high ratings in a genre they otherwise avoid. A dislike used to create a positive interaction, so adding the dislike could actually raise their prediction. The tests reproduced 79 to 82. The trained scorer now learns a combination independently of statements. A contradictory statement can lose its influence. The rating evidence supplies the positive part. The same rule recognises two individually weak subjects that work together. No particular actor, genre, theme, studio or identity is a rule.

Only eligible, directly rated works teach a pattern. A family's mean within that subject counts once. A shared subject and credit need two families at 4½ or better when they always coincide. For a subgroup, all inside votes must be 4 or better and at least two outside must average below 3. The chance of drawing that many liked families without replacement from the topic, times the number of repeated subgroups considered there, must be at most .05. This guards against some accidental discoveries when a title has many credits. It cannot establish causation. The strongest match counts once and has a neutral vote added. Its confidence is based on family count. No extra access to another user's tastes is involved.

## Against the ranked rows at cd8b6408

| Screen metric | Development | Validation |
| --- | ---: | ---: |
| Ordered pairs | 67.50 → 67.72% | 67.86 → 68.10% |
| Exception titles reaching 80 | 6 → 101 / 104 | 8 → 102 / 106 |
| Other titles in disliked genre below 50 | 764 → 811 / 1,154 | 444 → 454 / 1,136 |
| All fives reaching 80 | 2,827 → 2,904 | 3,901 → 3,991 |
| Weak titles reaching 80 | 2,596 → 2,592 | 2,563 → 2,561 |
| Titles rated 4+ below 50 | 2,038 → 2,010 | 1,944 → 1,929 |
| Fives below 50 | 352 → 329 | 405 → 391 |
| Personal lift | .35905 → .37418 | .35551 → .36074 |
| nDCG at 20 | 50.705 → 51.246 | 57.114 → 57.233 |
| Fives in first 20 | 1,232 → 1,262 | 1,557 → 1,573 |

The numbers count both arms. Changes by viewer are in [combinations.csv](combinations.csv). The accepted comparison starts at the ranked rows. Cumulative starts at the shared scorer in `1ea3a6f7`. Neither comparison had a clear individual ranking loss on either panel. Development viewer `exception-1` recovered from 72.94 to 74.41% after scoring 74.02% before feedback training. Validation genre nDCG fell from 53.278 to 53.084 even as its personal lift and five-star placements increased. Books and screen coverage were unchanged.

[Misses and unscored titles](screen-risk.csv) are a separate diagnostic added after the panel was fixed. Run `python3 risk.py` with one or more saved prediction paths. Count each title once per viewer and arm for `Seen`, even if multiple lists contain it. Confidence is observed only for stored matches. An absent stored result is unknown. Compared with the original scorer, 29 more development fives and four more validation fives are below 50, while the number of unscored fives dropped by 84 and 75. Expanding coverage alone can expose more misses.

## What I left out

- Using a maker rule with separate positive and negative pulls, or with strongest-first weighting, improved the average but clearly hurt a validation viewer. A minimum-history variant was also run on development.
- Automatically promoting every repeated positive pair with cooler outside examples cut development ranking to 66.70%. Seven viewers clearly lost ground. Screening possible coincidences improved that. An initial implementation checked separate minimum ratings on each side. I replaced them with the same family vote throughout so the comparison cannot contain more liked families than its population.
- Combining the screened model with a separate change to the missing-score fallback gave 67.72 and 68.10%. Validation viewer `five-2` fell 55.05 to 54.91%, interval −.31 to −.01 points. I separated the components and evaluated the trained part unchanged. That comparison reuses the same validation panel and is a diagnostic, not a fresh independent replication.
- Excluding refusals from the maturity switch reduced development five-star placements from 1,276 to 1,270 in the maker trial. Capping refusal mass at one fifth of the true rating count hurt two viewers. Discounting the first refusal reduced five-star misses from 329 to 289 in the minimum-history trial but also hurt two viewers. Reinstating the older four-cell terms left ranking flat and slightly reduced row quality.
- An optimism adjustment for uncertain scores halved five-star misses from 352 to 176 but hurt eight viewers and reduced personal lift. Substituting the viewer's shrunk mean for the neutral starting point of refusal-only traits cut those misses to 315 but lost ranking for five people. Neither passed development.
