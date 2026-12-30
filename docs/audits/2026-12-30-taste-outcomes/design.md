# Do likes, favourites and dislikes need different fits?

Use exactly the same personal training histories, held-out titles and feature matrix for every arm. Use the [independent benchmark fixtures](../2026-12-30-taste-viewers) once each for development and validation. No tuning between them.

Use only directly rated screen examples. Compare within viewer and medium. The same title appears once in each viewer's comparison. Both methods get the same genre, tag, studio and creator labels. Require a term to have occurred twice. Normalize by the square root of the number of labels in each family. Use the existing [ordered logistic solver](../../../src/lib/social/taste-v2-ordinal.ts) throughout.

- **One model** fits the complete star scale with shared effects. Read the probability above or below the relevant star boundary from this fit. All boundaries share the same ordering.
- **Separate models** fit one decision at a time. The events are at least four stars, exactly five, and at most 2½. Each model can learn different coefficients.
- If the history has only positives or only negatives for a question, it can only supply a constant for that question. Keep it in the results. It cannot order the target titles.

Use the repository's pairwise evaluator with a tie worth half. Measure Brier error, misses and false positives at one half. This is a comparison of two ways of training on the same information. It is separate from the production comparison with real rows, statement adjustments and action evidence. The raw probability threshold here has no connection to 50 on a Coast card.
