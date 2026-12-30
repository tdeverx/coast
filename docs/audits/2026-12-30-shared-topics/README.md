# Shared genre and theme checks

## Baseline

Measured on d0895c8a with Bun 1.4.5, PostgreSQL 19 and made-up data. Run `bun /path/to/timing.ts` from the checkout under test with a loopback `TEST_DATABASE_URL` and the project's dependencies. The script creates and removes a scratch database. Results are in milliseconds. Each measurement includes the first call, then skips three calls in total for warm statistics. The median and 95th percentile use 25 repeats for database reads and 101 for filtering.

The genre page starts with two local rows in parallel, one each for Movies and Shows. Both include card hydration. The script calls those handlers for an account with one five-star rating, with and without personalisation. Counts are the handlers' totals after their normal caps. Drama is the fixed-size control. Science Fiction starts as an exact-word query among different spellings and joined labels.

Library reads 10,000 available movies, then filters the received shelf in memory using the new interface's own function. The other 2,000 titles are shows. This measures local queries and filtering, excluding rendering, HTTP and third-party providers.
