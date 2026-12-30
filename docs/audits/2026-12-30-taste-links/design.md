# Joint test plan for links in a history

This is an offline simulation with invented events. The [fixed Coast benchmark](../2026-12-30-taste-viewers) cannot identify the effect of a lead leaving a series, a viewer's affection for a performer in a minor role, or a change in public reception. It has no such dated observations. Keep its viewers, numbers, protocol and decisions separate. Passing this simulation cannot admit any link into production.

## Forecasts

Draw two independent sets of 24 viewers. Each has 560 invented shows with genre, mood, writer, director and cast. The generator creates exceptions, a favourite partnership, a loved and a liked performer, and varying degrees of agreement across formats and people. It deliberately supplies some plausible links. Others add noise or measure the same thing twice. One group of friends agrees, one agrees in half the genres, one has independent opinions and the last disagrees. Opinions can be withheld.

1. Use the first 240 shows to train the existing personal scorer and estimate each viewer's rating history for subjects, individual credits and pairs. This is the baseline `v1`.
2. On the next 160 shows, use the earlier forecasts and later outcomes to learn corrections. Estimate enjoyment from errors against Coast's rating utility and interest from errors against the viewer's start rate. The same inputs can have different effects. Fit centred ridge regressions by 32 coordinate sweeps with a fixed penalty of 16. Reuse Coast's chronological gate for friends. Friend ratings only contribute to enjoyment, and must predate the viewer's own answer. Exclude hidden opinions.
3. Reserve the last 160 for evaluation. Their own eventual starts and stars cannot be features. A start is a separate simulated choice. The generator supplies the potential rating even for an unstarted title, which a live service cannot observe. Each example represents a different family. When there is a previous instalment, its earlier observations are available to all variants that use that field. Also refit the standard model on all 400 previous ratings for a baseline with the same number of outcomes.

## Comparisons fixed before the two runs

Check each group on its own. Fit them jointly, then remove each group in turn. Removing the three status indicators still leaves their interactions inside the change group. Also remove both groups together. Test a single weighted interruption instead, with a drop worth one, pause one half and falling behind one quarter, divided by one plus the change indicator and the magnitude of the prior audience decline. Those are test weights. The alternate flexible fit estimates the links with writer, director, lead or studio departures, the change in personal ratings, votes and the return of the team. Shrink earlier audience movement toward zero when the vote count is small.

Include an unrelated random value alone and in the full fit. Compare ordering within viewer with the [repository evaluator](../2026-11-23-taste-v2/evaluate.py), half credit for ties. For enjoyment also count four-star and five-star misses below 50 and high scores for weak titles and favourites. For interest compare starts with skips using ranking and mean squared probability error (Brier score). Count each viewer separately. Report poor trade-offs even when average ordering improves.

The development and validation seeds differ. Run the same source once per panel. Keep the generated examples out of Git. No real ratings, people, credentials, title names or provider responses are needed.
