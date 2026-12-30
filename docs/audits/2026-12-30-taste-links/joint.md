# What changed when the links worked together?

In a fictional world with these relationships, a model that can use them improved ordering for all 48 viewers. It also missed **more** liked titles. This makes a good test of the assumptions and a poor reason to turn on every link.

The [test plan](design.md) separates what someone would start from how much they would enjoy it. The [generator](links.ts) gives each person their own favourite collaboration, reaction to a pairing of mood and genre, interest in supporting roles, and transfer across adaptations. These are planted effects of varying sizes. The results measure whether the model can recover them. The [per-viewer file](links.csv) includes every comparison, even the ones that lost. There are 3,840 unseen titles per panel. The two panels are independent of the main Coast benchmark.

| Enjoyment ordering | Development | Validation |
| --- | ---: | ---: |
| Standard scorer on 240 earlier titles | 70.20% | 70.21% |
| Standard scorer refitted on all 400 | 71.21% | 70.91% |
| 240 plus corrections from the next 160, all groups | 75.93% | 75.90% |
| Remove subjects and tone | 74.78% | 74.77% |
| Remove the writing and directing pair | 75.66% | 75.77% |
| Remove performer prominence and stated affection | 75.84% | 75.85% |
| Remove source ratings | 75.90% | 75.97% |
| Remove earlier collection ratings | 75.37% | 74.88% |
| Remove drop, pause and lag indicators, keep interactions | 75.86% | 75.86% |
| Remove team changes and audience interactions | 76.22% | 76.08% |
| Remove completion, return, format and time pressure | 75.60% | 75.58% |
| Remove visible friend opinions | 75.69% | 75.54% |
| Add an unrelated random variable | 75.91% | 75.83% |

Relative to the 400-title refit, the full model improved for every viewer, with a minimum gain of 0.68 and 0.28 percentage points respectively. Five-star matches reaching 80 rose from 363 to 459 and 373 to 421. Fives below 50 fell from 5 to 2 and 4 to 1. But **four stars or better below 50 rose from 34 to 52 and 43 to 50**. The simulation has potential ratings for skipped titles and known previous instalments. Coast rarely has both. No production weights came from this test.

## What the separate questions picked up

- A favourite performer in a small role can get someone's attention. The role features alone ordered starts at 57.93% and 56.47%, with a 50% starting baseline. They barely moved rating order alone and slightly hurt it on both sets. Inside the full model they added 1.62 and 1.68 points to start ordering but only 0.09 and 0.05 to rating ordering.
- Credits alone can be misleading. The partnership group on its own added 0.18 points in one panel and lost 0.08 on the other. Adding it to the other groups helped both. Collections gave the strongest individual improvement in enjoyment. Adaptations had mixed results, even with a verified link.
- Several status signals tell the same story as a viewer's previous ratings. Giving the fit every interaction between status, audience and four personnel changes hurt 15 and 16 viewers compared with leaving out that group. Removing both interruption groups gave 76.17% and 76.12%. Replacing both with one discounted interruption gave 76.19% and 76.16%. A plausible direction, too small to rely on here.
- Start ordering was 77.32% and 76.32% with all groups. Brier error fell from .24668 to .19313 and .24759 to .19708 against predicting each viewer's prior rate. The initial study gives the fit the simulated time pressure. A service would need an observable substitute, such as the fraction of other active series slipping behind. It cannot know why a viewer is busy.

## Reproduction

Set `out` to an empty temporary directory. Use the pinned Bun and Python 3. The grader invokes the repository's existing pair ranking evaluator.

```sh
d=docs/audits/2026-12-30-taste-links
for panel in development validation
do
  bun "$d/links.ts" "$panel" "$out/$panel.json"
done
python3 "$d/links.py" "$out/development.json" "$out/validation.json" > "$out/links.csv"
```
