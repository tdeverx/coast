# Taste, people and pins

All examples and measurements use generated titles and viewers in disposable PostgreSQL 19 databases. The baseline is `1cd7a3ab`. The last measured scorer is `a631ac20`. The later lease fixture and newsletter work leave that scorer unchanged.

## Frozen cards and rows

I verified the [frozen files](../2026-12-30-taste-viewers/README.md) against their original SHA-256 checksums. These comparisons run the database refresh, card reader and first page of each row. A pair wins when the higher-rated title ranks higher. Ties count half and missing scores tie at neutral. A clear viewer loss requires the upper end of the paired 95% interval to be below zero across 400 resamples of title families.

| Panel | Screen pairs | Main → PR | Books, main → PR | Five-star cards at 80+ | Clear viewer losses |
| --- | ---: | --- | --- | --- | --- |
| Development | 14,736,300 | 67.74% → 67.74% | 53.08% → 53.08% | 2,904 → 2,904 | 0 of 24 |
| Validation | 14,649,512 | 68.12% → 68.12% | 53.08% → 53.08% | 3,990 → 3,990 | 0 of 24 |

The feed, genre and related-title rows also matched. Their top twenties contained 464, 402 and 396 five-star appearances in development and 615, 470 and 488 in validation. Feed personal lift held at 0.564 and 0.598 stars. A positive lift means these viewers liked their own rows more than the other viewers liked those same titles. The panels contain no large cast or private title answer experiment. Identical results are a regression check here.

- Development [per viewer](development-viewers.csv) and [per row](development-rows.csv)
- Validation [per viewer](validation-viewers.csv) and [per row](validation-rows.csv)

## Title answers for sparse histories

[This separate experiment](title-answers.ts) keeps four five-rating and four ten-rating viewers per set, each with the existing feedback switch off and on. Each supplies 16 more title answers, eight per screen medium, from an independent pool of works. A held-out family cannot supply an answer. Stars of 5 become Love, 4 to 4½ Like, 2 to 2½ Dislike and up to 1½ Hate. Middle ratings are skipped. Unrated answers train other titles at half weight. Stars win where both exist.

Each triple in the table is **no title answers / first implementation at 45a15194 / revised**. The first implementation added one full neutral vote to any trait learned from answers alone. The revision uses a minimum total weight of one for a positive estimate. A single Love moves it halfway from neutral and two independent Loves can move it further. Inferred negatives retain the neutral vote. It also keeps unrelated history in a title's own prediction.

| Panel and ratings | Liked under 50 | Missing among liked | Pair wins (%) | Five-star at 80+ | Three stars or less at 80+ |
| --- | --- | --- | --- | --- | --- |
| Development, 5 | 805 / 856 / 782 of 2,998 | 527 / 10 / 10 | 59.33 / 63.02 / 63.42 | 71 / 81 / 88 of 666 | 202 / 69 / 92 |
| Development, 10 | 660 / 640 / 612 of 4,116 | 161 / 7 / 7 | 59.81 / 61.12 / 61.57 | 364 / 283 / 431 of 1,442 | 335 / 140 / 203 |
| Validation, 5 | 928 / 558 / 514 of 4,226 | 552 / 24 / 24 | 58.11 / 61.35 / 61.92 | 487 / 437 / 549 of 1,238 | 485 / 304 / 410 |
| Validation, 10 | 525 / 426 / 416 of 5,380 | 245 / 6 / 6 | 59.45 / 61.86 / 62.50 | 722 / 479 / 591 of 2,042 | 351 / 154 / 187 |

Liked means at least four stars. Missing scores are separate from scores below 50. Compared with the first implementation, fewer liked titles fell under 50 in every group and more weaker titles reached 80. In the ten-rating validation group, 131 fewer five-star titles reached 80 than with no answers. These are fixed thresholds and the partly missing control is important context. No viewer had a clear pair-ranking decline.

I rejected a version without the neutral prior after two clear individual losses in development. Dropping answers to one fifth of a rating lost more liked titles. Delaying the change until more ratings were available offered little benefit. [Development](title-dev-final.csv), [validation](title-validation-final.csv) and [independent check](title-check-final.csv) include counts by viewer and feedback setting. The two delta columns compare the revised score with the indicated control or original. The earlier `unit` CSVs remain as intermediate results.

## Full casts and crew

[Role-size tests](../../../tests/taste-actors.test.ts) vary answer strength, history size, missing sizes, role size and conflicting genres. With eight ratings the same loved lead's measured contribution fell from 2.58 to 0.19 when the cast grew from 10 to 120 known credits in the original version. With part-size normalisation it is 17.41 in both, and both scores are 86. With 24 ratings both scores are 84. A single scene can draw attention without overturning a hated genre.

I also [tested halving crew weights](crew.ts) on six viewers in each of three scenarios. With 100 ratings, actor-driven ordering improved from 74.18% to 75.14%, mixed ordering fell from 75.98% to 75.71%, and crew-driven ordering fell from 77.18% to 75.18%. I kept the existing director and creator weights of 0.70 and writer weight of 0.65. The [original](crew-current.csv) and [halved](crew-half.csv) counts also cover ten ratings.

## Cost of one refresh

[Raw measurements](timings.csv) record three paired runs on the same Mac using Bun 1.4.5. The medians below include one viewer, 264 ratings and 10,800 scored targets. The [large cast fixture](ensemble.ts) supplies 120 credits per title to both checkouts. Main keeps only the first 20. The standard frozen timing run is separate.

| Metric | Main | PR |
| --- | ---: | ---: |
| Standard refresh | 1.205 s | 1.234 s |
| Full cast refresh | 1.667 s | 4.894 s |
| Credits retained across 11,064 titles | 221,280 | 1,327,680 |
| Distinct identities | 121,974 | 1,217,340 |
| Viewer traits, including cast | 681 | 741 |
| Cast traits alone | 540 | 600 |
| Viewer traits summed over all folds | 4,020 | 4,373 |
| All decoded models and evidence per viewer | 2.74 MiB | 2.56 MiB |
| Whole process peak during setup and refresh | 165 MiB | 262 MiB |
| Taste page | 82 ms | 509 ms |
| Person lookup, first / repeated | 10 / 10 ms | 314 / 38 ms |

Main found no matching cast entries for the person lookup. The PR returned twelve. Decoded heap is the difference after garbage collection around parsing one viewer's models and evidence. Process peak also includes the runtime, driver and synthetic catalogue. The largest PR peak was 320 MiB. The larger peaks and longer first reads are real costs of the additional credits.

[Large history](large-history.ts) measures a single fit of 1,000 rated films with 120 credits each. Avoiding unused one-off actor summaries cut the median from 580 to 375 ms and peak memory from 431 to 204 MiB with identical model output. [Large answer history](large-answers.ts) tests 1,000 answers or 900 answers and 100 ratings. Keeping only necessary per-answer corrections reduced median peak memory from 182 to 84 MiB and 190 to 130 MiB respectively, with matching output digests.

## Interface and Pin

The production build used an isolated catalogue of fictional works, portraits and viewers on loopback. External requests were held offline. The screenshots use Chromium at 1440 × 935 and 390 × 844.

| Check | Mac | Phone |
| --- | --- | --- |
| Private title answer | [Taste](taste-mac.png) | [Taste](taste-phone.png) |
| Person with four choices | [Actor](actor-mac.png) | [Actor](actor-phone.png) |
| Exact title, friend and actor | [Search](joined-mac.png) | [Search](joined-phone.png) |
| Pin, Manage and Report a problem | [Menu](pinned-mac.png) | [Menu](pinned-phone.png) |
| Match and Taste inside Manage | [Manage](manage-mac.png) | [Manage](manage-phone.png) |
| Last published score during a refresh | [Updating](pending-mac.png) | [Updating](pending-phone.png) |

Two open tabs switched Love to Dislike, changed Hate to Not interested, restored Hate with Undo, and verified that Pin and Unpin kept Love intact. Chromium and Firefox passed. Playwright WebKit completed the interactions and reported a ResizeObserver warning. A second check with the same playable title on upstream main and this branch reproduced the warning in both builds during the playback bar layout. The test kept reporting the event. The kit layout is unchanged. This was WebKit on a Mac, without a Safari application run or a physical phone.

A direct check of the local worker and match reader returned **92 match and 75 confidence** before Love, pending, republished, pinned, unpinned and after both shelf refreshes. Only the new answer set the pending flag. Provider tests also verify that pinning a title cannot activate a cached suggestion or transmit it as a recommendation seed. Ordinary favourite sync still uses the existing records.

## Reproduction

Use the frozen instructions above for ordinary panels. For the other tests run from the root of each measured checkout with `TEST_DATABASE_URL` pointing at a local PostgreSQL account allowed to create and drop scratch databases. Keep the audit scripts at an absolute path in the PR checkout. The helpers resolve the application from the working directory.

```sh
bun "$AUDIT/ensemble.ts"
bun "$AUDIT/large-history.ts"
bun "$AUDIT/large-answers.ts" 0
bun "$AUDIT/large-answers.ts" 100
bun "$AUDIT/crew.ts"
bun "$AUDIT/title-answers.ts" development > "$OUT/development.json"
bun "$AUDIT/title-answers.ts" validation > "$OUT/validation.json"
bun "$AUDIT/title-answers.ts" sparse-check > "$OUT/check.json"
python3 "$AUDIT/title-grade.py" "$ORIGINAL/development.json" "$OUT/development.json"
```

Use `45a15194` for the original title-answer arm and a separate output folder per checkout. Grade the other two sets the same way. The crew sensitivity comparison changes only the three crew starting weights in a disposable copy. Nothing in these fixtures estimates performance on a real library.
