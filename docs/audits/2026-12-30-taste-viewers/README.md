# Independent viewers and the rows they see

This is a fixed, synthetic comparison of Coast changes. It uses the real PostgreSQL job, card reader and recommendation endpoints. The code, panel seeds and decision rules are fixed before any new model is fitted. Keep later experiments and results in separate records.

## Two panels

Development and validation each draw a new catalogue and 24 independent viewers. Every viewer gets their own preferences for genres, themes, studios, creators and an unobserved style. The strength of the relationship across media also varies. Outcomes include viewer-specific noise and a tendency to award higher or lower ratings. Each viewer predicts the same titles as their peers within that panel. No target, watch, target rating or member of its family occurs in training.

Each of six groups has four viewers. The first three have five, ten or twenty ratings across the whole account. Selective viewers rate 160 things, mostly the ones they like. Exception viewers have 264 ratings and love a particular studio within a genre they hate. Three of their training films and three shows come from that studio in that genre. The last group has 264 ordinary ratings. Each viewer runs twice, with and without four statements and a separate set of unrated refusals. Both arms share observations and outcomes. The arms are repeated measures of the same viewer.

Each run hides 600 movies, 600 shows and 120 books. Books test a new medium with no reading history. Provider candidates use only the training seed's metadata, test metadata and generated popularity. Every URL uses the same visit seed. The job, catalogue and selection are entirely local. The timing fixture instead publishes one viewer with 264 ratings and 10,800 unseen screen titles. The timer includes the entire cold refresh and database commit. It excludes setup, migrations, query planning statistics collection and reading back the results.

## Decision rules

Develop on the first panel. Fix one candidate before evaluating the validation panel once. Retain the saved baseline predictions for future comparisons. Never use validation outcomes to select parameters. The separate smoke set checks the harness. Each new idea gets its own comparison and, if retained, its own commit. Stop after three consecutive performance ideas fail. Directional correctness and removal of double counting are requirements independent of optimisation.

- **Cards.** Count pairwise wins with the [repository evaluator](../2026-11-23-taste-v2/evaluate.py). Half credit for ties. Compare within viewer, arm and medium. The full-catalogue comparison counts an abstention as a neutral 50, only for evaluation. Also report both systems on their common scored titles, the number scored, and book results separately. Aggregate by eligible pairs. A change for cold books must improve the book comparison. A change for screen cards must improve the screen comparison.
- **Viewers.** For each viewer, resample entire title families 400 times, keeping both arms together. Report a clear regression if the upper end of the paired 95% interval is below zero. The intervals are descriptive and conditional on these viewers. Check all viewers, even when the pooled result improves.
- **Rows.** Request the first page of the ordinary feed, the genre row and the row related to a particular seed for each screen medium. Measure the first 20 hydrated cards, including provider positions, taste confidence, genre bonuses, exclusions and tie-breaking. Compare the gain in stars over this viewer's catalogue mean with the gain on the very same titles for the other 23 viewers. This difference is the personal lift. A list everyone sees has zero average lift. Also report discounted gain at 20 using the ideal ordering of the whole medium as the denominator. Missing places earn nothing. The same genre restriction therefore applies to both sides of a genre comparison. Cold books have one feed each.
- **Favourites.** Count actual five-star appearances in the top 20, including repetitions across different rows. Also count scores at 80 or above for five-star and weak titles. Distinguish stored scores from served cards. A lower count of stored high scores alone cannot establish whether people see fewer favourites.
- **Acceptance.** Require an improvement in the intended outcome on both panels. Check for individual declines as above. Require personal lift, discounted gain and favourite appearances to hold or improve overall in the affected rows. Keep the existing two-point tolerance on secondary rating comparisons and the share of five-star cards reaching 80. Report losses at fixed thresholds. A result confined to development or achieved by reducing coverage is insufficient.

The star error columns use the inverse of Coast's `ratingUtility` on scored targets. They are diagnostics. A match remains a personal fit score. The gate percentage counts eligible stored matches above 50 with positive confidence, divided by all stored target rows. It says nothing by itself about the order of the first page.

## Reproduction

Run the same copy of this directory from the root of each checkout under test, with the pinned Bun and a local PostgreSQL 19 `TEST_DATABASE_URL` that can create disposable databases. Use new absolute output paths outside Git. Save the inputs and their prediction files for comparison. The sample commands assume `audit` points at the frozen directory, `out` is a temporary directory, and `stage` names a checkout.

```sh
bun "$audit/run.ts" development "$out/$stage-development.json"
bun "$audit/run.ts" timing "$out/$stage-timing.json"
python3 "$audit/grade.py" "$out/before-development.json" "$out/$stage-development.json" "$out/comparison-development"
```

Use `validation` in place of `development` after selecting the candidate. The generated `viewers.csv` contains account and group results. The rows named `movie/0` and `movie/1` identify movies without and with feedback. The `rows.csv` file breaks down every list. The JSON includes both sides and the paired intervals. No program in this directory accepts an input from a real account.
