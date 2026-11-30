# Analytics performance · 30 November 2026

All measurements used generated data on loopback. PostgreSQL 17.11 ran in a disposable ARM64 container with four CPUs and 2 GB of memory. The application used Bun 1.4.4-canary.1 on macOS. No production records, provider services or credentials were used.

## Reproduce

Set `DATABASE_URL` to an **empty disposable database** named `coast_analytics_bench_…` and `COAST_DATA_DIR` to a temporary directory. The database benchmark refuses an occupied database. Use a fresh database for each full run.

```sh
bun scripts/migrate.ts
bun scripts/analytics-benchmark.ts
bun scripts/analytics-browser-benchmark.ts
```

The [database benchmark](../../scripts/analytics-benchmark.ts) seeds 24 profiles, 700 titles, 165,917 activity facts, discovery openings and 75 requests. Each report gets one warm-up followed by 20 timed reads. The [Chromium benchmark](../../scripts/analytics-browser-benchmark.ts) uses its own local page, six measured iterations per condition after warm-up, a 600-card grid and a short local video.

## Rechecking unchanged history

Each transaction queued the first 200 distinct profile/title pairs with watched activity, ordered by both IDs. We timed reconciliation, then read the transaction’s `n_tup_upd` for `analytics_facts`. The same fixture was used for both versions.

| Reconciliation | Five consecutive samples (ms) | Median | Fact rows rewritten per sample |
| --- | --- | ---: | ---: |
| Before | 425, 249, 255, 288, 337 | 288 ms | 7,900 |
| After | 84, 62, 59, 66, 65 | 65 ms | 0 |

The benchmark now asserts zero rewrites for unchanged facts. A separate freshly backfilled run under concurrent test load took 6.7 seconds for the first recheck, also with zero rewrites. Cold-start latency varies substantially.

## Report reads

| Warm report | Before p50 / p95 (ms) | After p50 / p95 (ms) |
| --- | ---: | ---: |
| Personal 30-day overview | 3 / 5 | 5 / 11 |
| Admin 30-day overview | 20 / 21 | 21 / 24 |
| Admin 30-day requests | 9 / 10 | 9 / 10 |
| Admin year discovery | 16 / 18 | 14 / 56 |
| Admin year title | 2 / 3 | 1 / 3 |
| Admin all-time habits | 222 / 287 | 206 / 277 |

A separate watchlist-heavy trial added 18,000 synthetic save facts after backfill. For fixture row `i`, the actor number was `1 + i % 24`, the work number was `1 + i % 700`, and the timestamp was `i % 670` hours before the run. We ran `ANALYZE analytics_facts` and used the same warm-up and 20-read method. Admin overview went from **72 / 149 ms** to **34 / 40 ms**. All-time habits went from **251 / 339 ms** to **225 / 248 ms**. Treat these as directional comparisons. Host load varied, and the second history recheck could remove synthetic saves for the 200 rechecked pairs because they lacked underlying watchlist records. The report runs retained percentiles only.

## Freshness and browser overhead

After backfill, a watch submitted just after a worker tick appeared in its title report **60.1 seconds** later. All **5,100 observations** from a burst of 50-event batches appeared in Discovery after **120.2 seconds**. This includes waiting for two actual scheduled ticks.

| Chromium shelf | Collection off | Collection on |
| --- | ---: | ---: |
| Median shelf paint | 33.3 ms | 33.5 ms |
| Scroll frame p95 | 16.8 ms | 16.7 ms |
| First video frame p50 / p95 | 14.6 / 15.3 ms | 15.0 / 16.3 ms |
| Median analytics requests / observations | 0 / 0 | 5 / 82 |

The browser fixture measures collection overhead independently of dashboard rendering, provider latency and network conditions.
