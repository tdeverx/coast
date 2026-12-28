# Continue, movement and glass on v0.6

All observations are local, starting from `6023958b`, with invented accounts, titles and art. Bun 1.4.5, PostgreSQL 19, Apple M4, Chromium 160.0.8195.19, Firefox 162, WebKit 27.2 and native macOS Safari 27.2. These measurements describe the fixtures. They do not establish performance on Zen, an iPhone, another GPU or a live library.

## C1 · Listening without a readable file

High confidence, wrong result. In `tests/audiobooks-db.test.ts` import a recording for a book with no readable file, listen, then ask Continue for only what can play now. The old reading query found it, the mixed work filter dropped it. Both now use the viewer's permitted recordings. The preview, mixed page and Finished each return one book, with listening and reading access kept separate. An unrelated viewer and a disabled provider return no playable book. No extra round trip is needed to decide which books a viewer may hear.

## M1 · Moving a control

High confidence, repeated style work. Compare v0.6 to the two speed commits through `b2a89077`. In a fitted Coastal Swap containing 10 or 50 buttons, alternate its width by a pixel and read offsetWidth after each of 100 writes. Warm both builds with ten changes, then alternate their order each round. This measures forced style and layout in isolation.

| Browser, 50 buttons | Six samples before (ms) | Six samples after (ms) | Median (ms) |
| --- | --- | --- | --- |
| Firefox | 44, 40, 39, 41, 39, 40 | 2, 4, 4, 1, 2, 3 | 40 → 2.5 |
| Chromium | 45.3, 38.3, 37.3, 36.3, 36.5, 37.1 | 1.3, 1.2, 1.3, 1.3, 1.3, 1.3 | 37.2 → 1.3 |

The changing width reached 73 of 113 descendants at ten buttons and 353 of 553 at 50. It now reaches zero by default. The player needs the moving width. On every animation frame for 850 ms after opening and again while closing, compare the Controls row with the pill. With just the first speed commit they separated by as much as 537 CSS px. With Swap sharing the width on request, the largest difference including the scale animation stayed within the original 16 px at 1365 × 840 and 10 px at 390 × 844. Desktop Safari also stayed within 16 px. The smaller viewport tests used the three automated engines.

With 100 idle controls, observed IntersectionObserver targets in the automated tests went from 109–110 to two. The shimmer covers the same distance in two seconds with 60 steps. Sampling the mask in the final player fixture yielded 29–30.3 changes per second, including 30 in native Safari.

## M2 · Measuring text as a row arrives

High confidence, repeated style calculations. A Chromium performance trace on a movie page showed a sequence of forced reads of SVG text length while the numbered cards mounted. Mount and remove a row of Rank cards six times per sample, comparing the two speed commits with the same kit using the shared pre-paint measurement pass. Across six samples the median count of style recalculations fell from 84 to 18 with ten cards and from 168 to 18 with 24 cards. Median layout count stayed at 18. Font readiness still triggers a second measurement. The SVG positions and sizes matched in all three automated engines. Ranked card screenshots matched exactly in Firefox and WebKit and to within one channel level in Chromium.

## G1 · Copying the glass during a scroll

High confidence, missed frames in Firefox. A tall edge (240 × 3464) beside a wide strip (1744 × 424) left a 1792 × 4352 canvas behind. One later picture needed only about 266,000 pixels, yet copying the entire canvas took 22–24 ms per frame. The renderer holds the peak for at least twelve frames. Suppressing the renderer in a local probe and changing the retention window isolated that work from fetching rows and capturing the scene.

The first experiment discarded the canvas every time it had more than three times the area needed. This increased resizing even on fast paths. The final rule uses the existing copy measurement. After a copy takes at least 8 ms (roughly half a 60 Hz frame), release the extra room on the next draw if more than two thirds would be spare. The packing, resolution, shaders and ordinary reuse window are unchanged.

### Reproduction

Use a local production build with 480 synthetic movies and twelve accounts, no background jobs or upstream requests. Warm Discover (movies) and a movie detail page by scrolling down in 520 px steps, then reset. From the top scroll 1,480 CSS px and back at a constant rate over 3.2 seconds with requestAnimationFrame. Record frame intervals, scratch canvas size and the renderer's copy measurement on each draw, zero for frames with no copy. Repeat four times per build, alternating order in foreground tabs at 1365 × 840 and 2× device scale. The comparison starts at the two speed commits and includes the player width, shared text measurement and canvas changes. Each engine ran alone. Times include local instrumentation.

| Engine and page | Copy p95 before (ms) | Copy p95 after (ms) | Median fps before → after | Median share of intervals above 24 ms |
| --- | --- | --- | --- | --- |
| Firefox Discover | 16, 15, 15, 16 | 8, 7, 7, 7 | 48 → 49 | 17.5% → 16.5% |
| Firefox movie | 21, 21, 24, 29 | 14, 15, 13, 14 | 50.5 → 55 | 16.5% → 7% |
| Chromium Discover | 0.1, 0.1, 0.1, 0.1 | 0.1, 0.1, 0.1, 0.1 | 59 → 59 | 2% → 2% |
| Chromium movie | 0.1, 0.1, 0.2, 0.1 | 0.1, 0.1, 0.2, 0.1 | 59.5 → 58.5 | 1% → 1% |

In Firefox the median of the mean canvas areas for frames with content fell from 1.13 to 0.56 million pixels on Discover and 2.54 to 1.30 million on movies. The cost was 2.5 more resizes per run at the median on each page. Chromium did not show a clear speed gain. Small-sample percentiles describe these runs only.

### Native Safari and visual checks

Safari ran at 1324 × 670 with 2× scaling. Alternate normal reuse and the measured release rule four times each in the same production page by withholding the preceding copy measurement for control runs. An unrelated process was using several cores during the first set. The median Discover frame rate was 22 → 20.5 and the movie result was 22 → 21.5. In a repeat under lower load the corresponding results were 21.5 → 21 and 23 → 23. The earlier sizing experiment at 60 Hz had also shown no consistent fps gain. A separate run of the original speed build found an idle frame interval of 33 ms before scrolling. Treat these as distinct environments. Safari still had long frames with the glass scene frozen during row changes.

With both test sessions signed in before capture, compare the two production builds in Chromium and Firefox at 0, 550, 1250, 1480, 1220, 720 and 0 px. All 28 pairs matched on visible row identities, canvas placement and sizing, scroll position and measured SVG text. No color channel differed by more than 6 out of 255. At most four pixels per 2730 × 1680 screenshot differed by more than five levels.

The estimated height of the unmounted movie rows differed on the short pass. Repeating two longer passes in 484 px steps through 12,100 px gave the same 40 row keys, order and dimensions each time on both builds, per page and engine. On returning to the top, measured page heights were 13,024 px (movie) and 14,987 px (Discover) in Chromium, and 13,025 and 14,988 in Firefox, for both builds.
