# Coast seasonal preset scroll benchmark

The median horizontal p95 across all 33 cases improved from 33.4 to 16.8 ms in the full pass. Vertical p95 stayed near 33 ms. Main-thread work decreased on both axes. Repeated runs of effects-heavy presets still had uneven frame pacing, especially on a feed with more than 400 mounted cards.

## Test setup

Authenticated local /for-you?view=watch, restored development database, 1,280 × 800 CSS px at DPR 1. Chromium on Apple M4, ANGLE Metal, GPU compositing and accelerated 2D canvas confirmed. Effects were set in the transient preview store. Both directions used native wheel gestures, then 180 ms settling time. Native fling speed was 6,600 px/s. The deep-feed comparison also used a sustained 1,600 px/s. The primary shelf was Requests. The page reset to its starting position between measurements. No uncaught page errors or HTTP 5xx responses were recorded in the full matrices.

The 33-case pass includes the shared visibility, shelf, social enrichment and seasonal painting changes. The smaller repeated runs also include the subsequent shared contact-layer fix for an 8 px Library overflow. The final paint adjustment for snow on rounded shoulders followed the main matrix. Measurements describe this browser and development build. Artwork caches and the dynamic recommendation feed can change between visits.

## All presets

Each cell lists vertical / horizontal. Frame intervals are measured on the main thread with requestAnimationFrame. Median and p95 are milliseconds. Slow frames exceed 50.0 ms after rounding to 0.1 ms, normalized per second. Main CPU and style recalculation are milliseconds per second of measured wall time. Each row is a single forward-and-return sample.

| Preset | Before p95 | Final median | Final p95 | Final slow frames/s | Final main CPU | Final style |
|---|---:|---:|---:|---:|---:|---:|
| Effects off | 33.3 / 16.8 | 16.7 / 16.7 | 33.3 / 16.7 | 0.0 / 0.0 | 343.7 / 96.7 | 53.2 / 2.4 |
| Clear | 16.8 / 33.2 | 16.7 / 16.7 | 16.7 / 16.8 | 0.0 / 0.0 | 105.9 / 93.8 | 3.5 / 1.8 |
| Lakeside rain | 33.4 / 33.4 | 16.7 / 16.7 | 16.7 / 16.7 | 0.0 / 0.0 | 390.0 / 446.3 | 37.7 / 22.7 |
| Sunshower | 33.4 / 33.5 | 16.7 / 16.7 | 16.8 / 16.8 | 0.0 / 0.0 | 420.6 / 476.9 | 50.9 / 42.0 |
| First frost | 16.7 / 33.4 | 16.7 / 16.7 | 16.8 / 16.7 | 0.0 / 0.0 | 241.0 / 264.5 | 29.7 / 36.4 |
| Blizzard | 33.4 / 33.4 | 16.7 / 16.7 | 33.4 / 33.4 | 0.9 / 0.0 | 434.2 / 560.3 | 66.7 / 50.1 |
| Sea breeze | 33.4 / 33.4 | 16.7 / 16.7 | 16.8 / 16.8 | 0.0 / 0.0 | 503.4 / 540.6 | 49.1 / 37.6 |
| Coastal squall | 33.4 / 33.4 | 16.7 / 16.7 | 16.7 / 16.8 | 0.0 / 0.0 | 248.5 / 396.3 | 1.7 / 1.8 |
| Mountain sleet | 50.0 / 33.3 | 16.7 / 16.7 | 16.7 / 16.8 | 0.0 / 0.0 | 461.7 / 551.3 | 53.9 / 45.9 |
| Morning fog | 33.3 / 33.3 | 16.7 / 16.7 | 16.8 / 33.4 | 0.0 / 0.0 | 373.4 / 554.4 | 32.4 / 64.2 |
| Winter | 66.6 / 33.4 | 16.7 / 16.7 | 33.4 / 33.3 | 0.0 / 0.0 | 486.5 / 635.2 | 60.1 / 35.2 |
| Spring shower | 66.7 / 66.7 | 16.7 / 16.7 | 33.4 / 33.4 | 0.0 / 0.0 | 530.0 / 663.4 | 85.1 / 43.4 |
| Meadow breeze | 83.3 / 50.0 | 16.7 / 16.7 | 33.4 / 33.3 | 0.0 / 0.0 | 487.3 / 607.2 | 79.5 / 44.6 |
| Spring garden | 33.4 / 33.4 | 16.7 / 16.7 | 33.3 / 16.8 | 0.0 / 0.0 | 473.9 / 591.6 | 58.2 / 34.9 |
| Midsummer | 16.8 / 33.4 | 16.7 / 16.7 | 16.7 / 16.7 | 0.0 / 0.0 | 278.3 / 392.7 | 5.2 / 2.9 |
| Northern lights | 50.0 / 50.1 | 16.7 / 16.7 | 16.7 / 16.8 | 0.0 / 0.0 | 397.0 / 371.4 | 55.5 / 31.3 |
| Fireside evening | 33.5 / 33.4 | 16.7 / 16.7 | 16.8 / 16.7 | 0.0 / 0.0 | 195.1 / 132.5 | 18.4 / 1.8 |
| Christmas | 66.7 / 33.4 | 16.7 / 16.7 | 33.3 / 16.7 | 0.0 / 0.0 | 582.4 / 586.2 | 51.2 / 32.7 |
| Christmas windows | 50.0 / 50.0 | 16.7 / 16.7 | 33.4 / 33.3 | 0.0 / 0.0 | 403.2 / 618.5 | 55.2 / 46.6 |
| Halloween | 50.0 / 50.0 | 16.7 / 16.7 | 33.4 / 33.3 | 0.0 / 0.0 | 470.9 / 623.7 | 58.2 / 37.9 |
| Halloween porch | 66.7 / 66.7 | 16.7 / 16.7 | 33.3 / 16.8 | 0.0 / 0.0 | 510.4 / 575.8 | 65.2 / 42.7 |
| Pride | 83.3 / 50.0 | 16.7 / 16.7 | 33.3 / 16.7 | 0.0 / 0.0 | 452.6 / 570.2 | 47.8 / 32.3 |
| Pride parade | 33.4 / 33.4 | 16.7 / 16.7 | 33.4 / 33.4 | 0.0 / 0.0 | 530.2 / 636.9 | 65.6 / 37.7 |
| Valentine’s matinee | 33.4 / 33.4 | 16.7 / 16.7 | 33.4 / 16.8 | 0.9 / 0.0 | 522.9 / 653.3 | 63.2 / 40.0 |
| Lunar New Year | 50.0 / 33.4 | 16.7 / 16.7 | 33.3 / 16.8 | 0.0 / 0.0 | 467.0 / 591.4 | 58.3 / 36.2 |
| Diwali evening | 33.4 / 33.4 | 16.7 / 16.7 | 16.7 / 16.8 | 0.0 / 0.0 | 196.0 / 149.8 | 3.5 / 1.8 |
| Eid night | 33.4 / 33.4 | 16.7 / 16.7 | 16.7 / 16.8 | 0.0 / 0.0 | 93.3 / 117.1 | 5.3 / 3.0 |
| Día de Muertos | 33.4 / 33.4 | 16.7 / 16.7 | 33.4 / 33.4 | 0.0 / 0.0 | 635.6 / 636.0 | 73.6 / 36.8 |
| New Year’s Eve | 33.4 / 33.4 | 16.7 / 33.3 | 50.0 / 33.4 | 1.6 / 0.0 | 676.5 / 664.4 | 110.0 / 49.8 |
| Film premiere | 33.3 / 33.4 | 16.7 / 16.7 | 33.3 / 16.7 | 0.0 / 0.0 | 249.4 / 184.9 | 7.4 / 6.5 |
| Deep ocean | 150.0 / 66.7 | 16.7 / 16.7 | 33.4 / 33.3 | 0.0 / 0.0 | 584.8 / 628.1 | 53.7 / 36.8 |
| Arcade night | 50.0 / 33.5 | 16.7 / 16.7 | 33.4 / 33.3 | 0.0 / 0.0 | 548.9 / 636.7 | 71.5 / 35.1 |
| Bookshop after hours | 33.3 / 33.4 | 16.7 / 16.7 | 16.8 / 33.3 | 0.0 / 0.0 | 460.0 / 578.6 | 39.1 / 42.5 |

## Combined timing

| Metric | Before vertical | Final vertical | Before horizontal | Final horizontal |
|---|---:|---:|---:|---:|
| Median preset p95 (ms) | 33.4 | 33.3 | 33.4 | 16.8 |
| Total main thread (ms/s) | 731.7 | 417.6 | 718.8 | 480.9 |
| Total style recalculation (ms/s) | 379.9 | 47.7 | 361.8 | 31.0 |
| Intervals longer than 51 ms | 30.0 | 2.0 | 25.0 | 0.0 |

## Scroll positions

- Initial vertical, 33 cases. Travel 2,160 px out and 2,160 px back. Maximum cross-axis movement 0 px. Maximum reversal 0 px.
- Initial horizontal, 33 cases. Travel 4,022 px out and 4,022 px back. Maximum cross-axis movement 0 px. Maximum reversal 0 px.
- Final vertical, 33 cases. Travel 1,729–2,160 px out and 1,729–2,160 px back. Maximum cross-axis movement 0 px. Maximum reversal 431 px.
- Final horizontal, 33 cases. Travel 4,022 px out and 4,022 px back. Maximum cross-axis movement 0 px. Maximum reversal 0 px.

One stationary document offset moved up 431 px during the final matrix. We sampled offsets in that run. The independent controlled 431 px shelf-collapse test measured a stable Activity heading. The longer native-gesture run below also recorded a document adjustment while the visible content stayed in place.


## Repeated representative runs

Three alternating repetitions for each preset, same shelf and distances. “Before” was captured before the shared skeleton animation change with some renderer work already landed. Each value is the median across the repetitions, listed as vertical / horizontal.

| Preset | Before p95 | After p95 | Before style ms/s | After style ms/s | Before main ms/s | After main ms/s |
|---|---:|---:|---:|---:|---:|---:|
| Effects off | 16.8 / 50.0 | 16.8 / 16.7 | 375.3 / 389.0 | 8.5 / 5.3 | 724.0 / 753.5 | 130.6 / 136.4 |
| Spring shower | 33.4 / 33.4 | 66.7 / 49.9 | 324.0 / 227.9 | 99.4 / 67.1 | 746.9 / 649.5 | 418.4 / 561.2 |
| Deep ocean | 33.4 / 33.4 | 50.0 / 33.4 | 272.7 / 223.3 | 40.2 / 45.4 | 710.3 / 683.5 | 389.5 / 503.5 |
| Pride | 50.0 / 33.4 | 66.8 / 50.0 | 432.6 / 293.8 | 91.3 / 54.5 | 800.8 / 701.3 | 419.2 / 533.9 |

## Visual anchor checks across a longer route and second shelf

Shelf Discover comedy TV shows.

| Preset | Page out / back (px) | Shelf out / back (px) | Largest cross-axis scroll offset change |
|---|---:|---:|---:|
| Effects off | 5,329 / 5,329 | 4,022 / 4,022 | 0 px |
| Lakeside rain | 6,190 / 6,190 | 4,022 / 4,022 | 0 px |
| Pride parade | 7,052 / 7,052 | 4,022 / 4,022 | 0 px |
| Fireside evening | 7,052 / 7,052 | 4,022 / 4,022 | 0 px |
| New Year’s Eve | 8,195 / 7,839 | 4,022 / 4,022 | 356 px |

The document shrank 356 px during a horizontal gesture. Its scrollTop decreased by the same amount. The same visible shelf heading moved from 149.9 to 149.5 px and its surviving card from 203.9 to 203.5 px. Reading both on every frame distorts timing, so this run is used for visual stability only.

## Explicit first keyframe

In a separate effects-off A/B, every skeleton was allowed to animate again, irrespective of viewport, with only the presence of a fully opaque first keyframe changed. Values are median over repetitions, listed vertical / horizontal.

| Keyframes | Samples | p95 (ms) | Style (ms/s) |
|---|---:|---:|---:|
| implicit | 4 | 33.4 / 33.3 | 167.8 / 212.4 |
| explicit | 4 | 33.4 / 41.6 | 185.6 / 211.6 |

## Loading animation invalidations before

Chrome tracing includes invalidation tracking and a CPU profile. This separate run disables per-frame position reads. Counts are skeleton animation invalidations during a complete round trip.

| Preset | Vertical | Horizontal |
|---|---:|---:|
| off | 6,987 | 8,858 |
| blossom | 4,183 | 5,518 |
| ocean | 4,984 | 5,518 |
| pride | 3,916 | 5,251 |

## Loading animation invalidations after

Chrome tracing includes invalidation tracking and a CPU profile. This separate run disables per-frame position reads. Counts are skeleton animation invalidations during a complete round trip.

| Preset | Vertical | Horizontal |
|---|---:|---:|
| off | 2,745 | 3,657 |
| blossom | 2,579 | 2,548 |
| ocean | 1,560 | 2,373 |
| pride | 1,218 | 1,827 |

On the effects-off horizontal trace, animated MediaCard artwork caused 8,858 invalidations across 90 nodes before the change and 27 afterward. The remaining 3,630 invalidations in that repeat came from shelf loading placeholders. Total recorded layout-tree update time fell from 701 ms to 114 ms.

## Longer timing run on final source

Second shelf Adventure movies you might like. Native scroll with ordinary frame sampling. Values are single round trips. Cold recommendation and artwork loading can continue while traversing the feed.

| Preset | Page out / back (px) | Shelf out / back (px) | Page p95 (ms) | Shelf p95 (ms) |
|---|---:|---:|---:|---:|
| Effects off | 8,000 / 8,000 | 4,022 / 4,022 | 133.3 | 50.0 |
| Winter | 8,000 / 8,000 | 4,022 / 4,022 | 733.3 | 133.3 |
| Lakeside rain | 8,000 / 8,000 | 4,022 / 4,022 | 766.7 | 66.7 |
| Pride parade | 8,000 / 8,000 | 4,022 / 4,022 | 766.5 | 100.0 |
| New Year’s Eve | 8,000 / 8,000 | 4,022 / 4,022 | 350.0 | 66.8 |

New Year’s Eve was the one vertical p95 regression in the full single-pass comparison (33.4 to 50.0 ms). Its three-repeat median on final source was 66.6 ms vertically and 33.4 ms horizontally.

## Deep-feed experiments

The 8,000 px stress run showed long main-thread frame intervals while scrolling through a populated feed, including with effects off. We tested browser rendering skips in disposable styles on fresh authenticated visits. The same page alternated between the standard layout and a candidate with measured shelf heights. Per-frame scroll reads were disabled for these comparisons.

| Candidate | Speed | Preset | Cases per style | Standard p95, V / H | Candidate p95, V / H | Standard main ms/s, V / H | Candidate main ms/s, V / H |
|---|---:|---|---:|---:|---:|---:|---:|
| Whole section | 6600 | Effects off | 2 | 75.0 / 49.9 | 183.4 / 16.8 | 295.3 / 436.5 | 173.9 / 195.7 |
| Whole section | 6600 | Lakeside rain | 2 | 266.6 / 66.7 | 150.0 / 41.8 | 448.6 / 803.7 | 434.8 / 552.3 |
| Row rail | 1600 | Effects off | 2 | 41.7 / 25.1 | 33.3 / 16.7 | 203.1 / 288.9 | 106.2 / 112.6 |
| Row rail | 1600 | Lakeside rain | 2 | 108.4 / 75.1 | 91.7 / 83.3 | 369.6 / 746.6 | 229.2 / 336.0 |

Whole section fixture measured 8,893 px of document travel, 24 shelves, 454 cards and 15,486 attached elements, with a 125 MiB JS heap after warm-up.

Row rail fixture measured 8,701 px of document travel, 22 shelves, 401 cards and 15,285 attached elements, with a 123 MiB JS heap after warm-up.

The whole-section experiment improved horizontal scrolling and worsened vertical scrolling with effects off. The row-rail experiment produced a 787 px document-offset adjustment during horizontal rain input. Its timing run sampled endpoints, so the visual displacement of that particular adjustment is unknown. Both were temporary browser experiments.

## Contact-layer comparison

The installed renderer and the geometry-optimized renderer from immediately before the overflow fix ran in the same tab. The only swapped module created and anchored the small canvas that carries the accumulated snow, confetti or water. Each full mix was torn down and remounted before the next gesture.

| Preset | Cases per implementation | Previous p95, V / H | Contained p95, V / H |
|---|---:|---:|---:|
| Spring shower | 2 | 50.0 / 41.6 | 58.4 / 50.1 |
| Pride | 2 | 75.1 / 33.4 | 74.9 / 41.7 |

Each preset had two samples per module. The data supports keeping the document-width fix. Test load and feed contents affect frame pacing enough that the difference between two runs should not be used to predict production frame rate.

## Production build spot check

The final production bundle ran on loopback against the development snapshot, with sync workers paused. The authenticated watch feed had 254 mounted media cards and 16 visible shelf sections after warm-up. Each preset used the same tab and the normal transient settings store. Native wheel gestures travelled at 1,800 CSS px/s. Only animation-frame timestamps were sampled during gestures.

| Preset | Page travel each way | Shelf travel outward | Page median / p95 | Shelf median / p95 |
|---|---:|---:|---:|---:|
| Effects off | 6,190 px | 2,789 px | 16.7 / 49.9 ms | 16.7 / 50.0 ms |
| Winter | 6,190 px | 3,984 px | 16.7 / 100.0 ms | 66.6 / 100.0 ms |
| Lakeside rain | 6,190 px | 3,984 px | 33.4 / 83.4 ms | 66.6 / 116.6 ms |
| Pride | 6,190 px | 3,984 px | 33.4 / 183.4 ms | 66.6 / 100.0 ms |

These are single round trips in a changing feed. The shelf appended more titles after the first pass. All four horizontal returns reached the initial card and held their page offset. The page offset changed during one vertical return. This timing pass did not track a visual anchor during that event. Heavy presets still have visible hitches in a populated feed.

## Rounded artwork

On circular people cards the original snow gradient reached its darkest color partway down the shoulder. The gradient and the underside of the snow now follow each corner’s ellipse. Chromium and WebKit checks cover a circular portrait at rest and on hover. A seeded Chromium microbenchmark at 2× DPR measured 0.04 ms of command submission per cached circular strip repaint and 0.03 ms per poster, unchanged at that precision.
