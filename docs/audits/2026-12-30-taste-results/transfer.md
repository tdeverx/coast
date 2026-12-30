# When can a brand-new medium borrow a subject?

A person who likes science fiction across films and shows may want a match on a science fiction book before they have rated one. A person who gives high marks to most of what they watch offers much less evidence about which subjects stand out.

The experiment uses the [frozen viewers](../2026-12-30-taste-viewers), the real publication, saved card scores, the actual reading feed and the repository ranking evaluator. Each viewer has 120 unseen books and no reading history, with and without statements. In this test the same topic can be a genre on screen and a subject under another spelling on the book. Book subjects and screen genres are the only common metadata in the fixture. The [viewer results](transfer.csv) keep the three candidates and the two panels distinct.

## Independent comparisons against a32c2bf0

| Book measure | Development | Validation |
| --- | ---: | ---: |
| Ordering before transfer | 52.81% | 52.58% |
| Repeated positive ratings in two media | 54.68% | 53.74% |
| Higher mean than the viewer's other families in both media | 54.20% | 53.79% |
| Unusually frequent high ratings in both media | 53.08% | 53.08% |
| Titles receiving a score with the third rule | 748 → 826 of 5,760 | 727 → 864 of 5,760 |
| Personal lift in actual book rows | .19836 → .22731 | .15480 → .19752 |
| nDCG at 20 | 23.751 → 26.695 | 22.023 → 28.063 |
| Five-star books in first 20 | 68 → 75 | 59 → 76 |
| Five-star books without a score | 630 → 618 | 629 → 610 |
| Five-star books below 50 | 28 → 28 | 30 → 30 |
| Five-star books reaching 80 | 66 → 66 | 58 → 58 |
| Weak books reaching 80 | 103 → 103 | 105 → 105 |

Only the third rule passed the individual check. The first two produced more placements but validation viewer `selective-4` lost 11.18 and 6.07 percentage points respectively. Under the third rule only three development and six validation viewers gained predictions. All nine improved in the two arms combined. For development viewers with feedback alone, ordering slipped by 0.01 percentage point. The other 39 viewers and the screen scores stayed unchanged. The results do not establish that the rule works as well in games, comics or music. The same label may mean different things, and two people can have completely opposite preferences by medium.

## Rule

Use a subject once per rated family. Each family's mean counts once. In a medium with a personal share of four-star-or-better families of `p`, a subject seen in `n` families must have at least two liked families and more than `np + 1.96 √(np(1−p))` likes. This is a conservative selection heuristic, not a significance guarantee across all labels. Require positive net evidence and independent support in at least two media. Any medium with net negative evidence vetoes borrowing that subject.

A shared preference starts at 50, uses half the ordinary range and three neutral votes, and must round above 50. The score cannot exceed 75 before statements. Confidence uses the support of the strongest topic and is capped at 50. A repeated alias cannot manufacture more certainty. Only the owner's enabled media contribute. A medium with its own observations and every held-out fold remain independent.

## Earlier checks

- Freely sharing signed scores caused far more false negatives. An exploratory rating-only projection took book ranking from 52.81% to 56.31% on development but put 80 actual fives below 50 instead of 28. A positive-only version still clearly harmed a viewer. A first pass that mistakenly provided book metadata beyond the SQL reader was discarded.
- In a separate stress test, sharing across two media with independent tastes gave roughly chance ordering, and sharing when the tastes were opposite gave about 32%. Blending after four target ratings could reduce ordering from 54.49% to 47.65% in the opposite case. Keep the rule limited to an empty medium.
- The first two changes above failed even though their overall results looked good. Each algorithm used one validation run. The same panel has been used for several separate decisions. This is weaker evidence than an entirely new population.

## Publication check

The experimental shortlist visited every book for an eligible reader. The implementation skips candidates that cannot supply a matching subject. On the development replay all 63,360 card scores, stored score values, confidence values and all 336 lists matched. The only differences in predictions were 1,042 omitted empty cache entries. The trial CSV therefore counts more warm rows, including those with null scores. I kept the original validation predictions untouched. The timing fixture published all 10,800 eligible screen titles from 264 ratings in 1.381 seconds on a local PostgreSQL 19 cluster. This is one cold refresh, not a performance guarantee.
