# When a friend's opinion helps

This is an offline test of Coast's existing peer study on [two generated panels](../2026-12-30-taste-viewers). The card baseline is `cd8b6408`. No real friendships, forecasts, users or provider records enter this test. There is no change to the personal scorer, disclosure rules, consent or stored matches.

Each viewer has four simulated friends. One draws a fresh rating from the same underlying taste with independent noise. A specialist does the same for half the primary genres and reverses their own noisy rating for the other half. An unrelated friend is the next fictional person, wrapping at the end. The opposite friend reverses their own independently generated rating everywhere. The reversal is synthetic and deliberately extreme. Neither the friend's rating nor the gate sees the target viewer's future answer.

For each viewer, arm and medium, the first 240 titles simulate forecasts followed by the viewer's later ratings. They calibrate the existing chronological gate. The other 360 are for evaluation only. The script asserts that no family crosses the boundary. A local genre comparison can admit or veto a friend whose general record suggests the reverse. The unconditional comparison always gives the friend's rating the same 15% weight. Targets with no personal forecast are excluded everywhere. Rankings use the repository evaluator within viewer, arm and medium. Counts include both arms.

| Panel | Friend | Scored | Assisted | Alone | Always blend | With gate | Liked below 50 before → after | Fives at 80 before → after |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Development | Shared | 33,375 | 19,709 | 68.55% | 74.18% | 71.95% | 1,239 → 980 | 1,736 → 1,852 |
| Development | Specialist | 33,375 | 4,406 | 68.55% | 66.17% | 69.19% | 1,239 → 1,150 | 1,736 → 1,747 |
| Development | Unrelated | 33,375 | 1,435 | 68.55% | 66.43% | 68.56% | 1,239 → 1,238 | 1,736 → 1,735 |
| Development | Opposite | 33,375 | 0 | 68.55% | 58.43% | 68.55% | 1,239 → 1,239 | 1,736 → 1,736 |
| Validation | Shared | 33,490 | 18,346 | 68.58% | 74.01% | 71.52% | 1,151 → 999 | 2,359 → 2,602 |
| Validation | Specialist | 33,490 | 3,453 | 68.58% | 65.75% | 68.98% | 1,151 → 1,115 | 2,359 → 2,367 |
| Validation | Unrelated | 33,490 | 1,140 | 68.58% | 66.05% | 68.58% | 1,151 → 1,136 | 2,359 → 2,357 |
| Validation | Opposite | 33,490 | 0 | 68.58% | 59.45% | 68.58% | 1,151 → 1,151 | 2,359 → 2,359 |

[Each viewer](friends.csv) improved for a genuinely shared taste. Two development viewers lost up to 0.19 points for a specialist. The gate still admitted unrelated opinions, with 11 and 12 viewers losing some ranking and one and two fewer favourites at 80. These are descriptive differences. The simulation knows which friends are similar. Coast has to infer that with much less data. This study does not establish that changing real rows would help.

The current study checks the relationship and visibility at read time. A cached change would also have to stop using any evidence immediately when consent, friendship or visibility changed. Keep this as a test.

## Reproduce

Use the saved fictional predictions from the [row comparison](rows.md). From the repository root run the following commands with `out` set to the directory containing those two JSON files.

```sh
study=docs/audits/2026-12-30-taste-results
for panel in development validation
do
  bun "$study/friends.ts" "$out/weighted-$panel.json" > "$out/friends-$panel.json"
done
python3 "$study/friends.py" "$out/friends-development.json" "$out/friends-validation.json"
```
