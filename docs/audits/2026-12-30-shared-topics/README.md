# Shared genre and theme checks

## Baseline

Measured on d0895c8a with Bun 1.4.5, PostgreSQL 19 and made-up data. Run `bun /path/to/timing.ts` from the checkout under test with a loopback `TEST_DATABASE_URL` and the project's dependencies. The script creates and removes a scratch database. Results are in milliseconds. Each measurement includes the first call, then skips three calls in total for warm statistics. The median and 95th percentile use 25 repeats for database reads and 101 for filtering.

The genre page starts with two local rows in parallel, one each for Movies and Shows. Both include card hydration. The script calls those handlers for an account with one five-star rating, with and without personalisation. Counts are the handlers' totals after their normal caps. Drama is the fixed-size control. Science Fiction starts as an exact-word query among different spellings and joined labels.

Library reads 10,000 available movies, then filters the received shelf in memory using the new interface's own function. The other 2,000 titles are shows. This measures local queries and filtering, excluding rendering, HTTP and third-party providers.

## Resolved names

[All 275 names, 397 direct spellings, wider pages and the three splits](names.md) come from the shared vocabulary. Politics is a theme. The editor’s literal joined label uses `?exact=1` to keep it separate from a provider bookmark. For instance, a manual War & Politics opens its own page. The old joined URL without the flag opens War. Use a title’s own clues when reading provider metadata.

## Performance after the change

Same machine, Bun and PostgreSQL as [before](before.json). The [new samples](after.json) include all warm calls and each first call. Only the first Science fiction request begins with no topic index. The next rows can reuse the same index. The two movie and show requests start together.

| Handler | First before → after, ms | Median before → after, ms | p95 before → after, ms | Results before → after |
| --- | ---: | ---: | ---: | ---: |
| Science fiction, generic | 42.84 → 64.33 | 20.86 → 22.51 | 25.20 → 27.80 | 1,200 → 1,500 |
| Science fiction, personal | 42.58 → 48.32 | 33.31 → 35.89 | 35.00 → 37.50 | 1,199 → 2,500 |
| Drama, generic | 20.39 → 25.05 | 20.65 → 25.01 | 21.43 → 25.94 | 2,000 → 2,000 |
| Drama, personal | 59.22 → 44.46 | 54.40 → 44.96 | 60.02 → 47.92 | 4,000 → 4,000 |
| Movies shelf | 32.07 → 19.61 | 29.44 → 15.91 | 40.15 → 17.31 | 10,000 → 10,000 |
| Science fiction filter | 0.852 → 0.684 | 0.110 → 0.093 | 0.141 → 0.132 | 1,000 → 3,000 |
| Drama filter | 0.188 → 0.146 | 0.140 → 0.150 | 0.189 → 0.162 | 10,000 → 10,000 |

The first index build costs time. The largest warm median increase was 4.37 ms on the generic Drama control. The largest decrease was 13.53 ms on the shelf. These are server and in-memory measurements. They cannot establish perceptibility on every device.

An earlier version took 85.47 ms on the first generic request. Its plan looked up a snapshot for each title and joined unrelated media tables. [Ten interleaved query samples per plan](query-comparison.json) measure the original combined query, then one medium alone, then a single preferred snapshot selection for the whole medium. Each returned the same IDs, genres, flags and tags across all 12,000 titles. Small lookups still read only the requested IDs. Only catalogue labels are reused. The caller restricts visible IDs before returning names and counts.

## Frozen Taste panels

[Fixture, decision rules and grading](../2026-12-30-taste-viewers/README.md) stayed unchanged. Baseline d0895c8a predates the admin-only finish to #167. Results below cover 24 independent fictional viewers per panel, in both feedback arms. The [development](development/viewers.csv) and [validation](validation/viewers.csv) reports include the paired viewer intervals. Compare [development baseline](development/before-viewers.csv) and [validation baseline](validation/before-viewers.csv). Each arm has a movie, show and book group. Empty intervals indicate a pooled line.

| Measure | Development before → after | Validation before → after |
| --- | ---: | ---: |
| Movies and Shows ordered correctly | 67.74% → 67.74% | 68.12% → 68.12% |
| Movies | 67.94% → 67.94% | 67.61% → 67.61% |
| Shows | 67.55% → 67.55% | 68.64% → 68.64% |
| Books | 53.08% → 53.08% | 53.08% → 53.08% |
| Screen five-star matches at 80+ | 2,904 → 2,904 | 3,990 → 3,990 |
| Screen personal lift in stars | 0.37425 → 0.37425 | 0.36078 → 0.36078 |
| Screen nDCG at 20 | 51.2529 → 51.2529 | 57.2031 → 57.2031 |
| Five-star appearances on screen rows | 1,262 → 1,262 | 1,573 → 1,573 |

No viewer had a clear decline. The same [development rows](development/rows.csv) and [validation rows](validation/rows.csv) can be compared to their [first](development/before-rows.csv) and [second](validation/before-rows.csv) baselines. The frozen catalogues have few edge cases. Separate unit and database tests cover the label splits, an empty override, original answers, narrower topics and restricted home profiles.

### Alternatives dropped

1. Replacing every learned feature ID with a shared label reduced book accuracy from 53.08% to 53.00% on [development](development/rejected-learned-labels.csv) and to 52.76% on [validation](validation/rejected-learned-labels.csv). Book coverage fell from 826 to 687 and from 864 to 753. Clear declines were five-1, ten-1 and selective-4 on development, then five-2 and full-2 on validation, all in books. Preserve ordinary IDs. Split joined provider genres in the worker only where evidence is clear.
2. A second genre bonus for known themes reduced development screen lift from 0.37425 to 0.36116 and five-star row appearances from 1,262 to 1,257. Themes still contribute to Taste and can open pages. Only confirmed genres supply the genre bonus.
3. Using the new label’s spelling in an existing tie-break changed five rows. Keep the requested value for the ordering seed while resolving the page separately.

## Browser checks

[Search on Mac](screens/search-mac.png) and [phone](screens/search-phone.png), [Time travel on Mac](screens/time-travel-mac.png) and [phone](screens/time-travel-phone.png), [About](screens/about-mac.png), [Your taste on Mac](screens/taste-mac.png) and [phone](screens/taste-phone.png). All names, artwork and history are fixtures. Chromium on macOS used 1440 × 935 and 390 × 844 viewports.

The search and topic checks also ran in Firefox and WebKit. The offline fixture intentionally cannot load external provider rows. A WebKit desktop run completed the navigation assertions but reported ResizeObserver errors on title loads. The same six title types caused the same warning on unmodified main. There was no live provider, physical phone, Safari app, production dataset or end-to-end paint timing in this check.
