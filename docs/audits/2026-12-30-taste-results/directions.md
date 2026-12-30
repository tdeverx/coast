# When the model has no number yet

Two very different situations can look alike. A viewer has rated two independent stories by the same maker highly. Another viewer has only said they like one of the genres. In the first case the repeated favourite can already supply a prediction. In the second the statement starts at 50. A low number from a pair of poor ratings used to appear under “From what you said” after adding a like. Conversely a dislike could supply a high prediction that had been missing before the edit.

The pending calculation now learns the repeated favourite before it sees any statement. Each family casts one vote. The rated title cannot teach itself. A partial statement takes up its place in the usual strongest-first order for just the share it has left. For example, a statement with a quarter of its strength left gets a quarter of the result with it present and three quarters with it absent. This stops a nearly cancelled preference from pushing another down the order for the entire calculation. When several exceptions apply, the strongest restriction on the movement wins. A trained prediction is never adjusted again.

## Results

The [fixed comparison](../2026-12-30-taste-viewers) starts at `33412eef`. The [viewer file](directions.csv) also compares the whole series since the shared card scorer at `1ea3a6f7`. There are no clear individual losses on either comparison. The cold correction is a direction requirement. It would fail the strict row quality rule for an optional optimisation because validation discounted gain fell by 0.030.

| Screen measure | Development | Validation |
| --- | ---: | ---: |
| Pair ranking | 67.72 → 67.74% | 68.10 → 68.12% |
| Personal lift | .37418 → .37425 | .36074 → .36078 |
| nDCG at 20 | 51.246 → 51.253 | 57.233 → 57.203 |
| Five-star appearances in first 20 | 1,262 → 1,262 | 1,573 → 1,573 |
| Five-star cards reaching 80 | 2,904 → 2,904 | 3,991 → 3,990 |
| Weak cards reaching 80 | 2,592 → 2,591 | 2,561 → 2,561 |
| Liked cards below 50 | 2,010 → 2,012 | 1,929 → 1,931 |
| Five-star cards below 50 | 329 → 330 | 391 → 391 |

## Alternatives

Giving a partial exception a squared weight left development ranking essentially flat by itself. The [earlier combination](combinations.md) including it failed an individual check. Removing the wider term altogether gave 67.71%. Letting an explicit exception fully cancel a broader one while retaining graded evidence from ratings gave 67.72%. The latter two lost ground for the same three development viewers with twenty ratings. Both stopped there.

The unit cases include whole-point scores from 0 to 100, conflicting claims, no published score and repeated families. An additional local stress run checked 482,040 before-and-after comparisons with different mixes of declared and rated traits. These are checks of the direction of edits. They do not establish how accurately any particular person will be predicted.
