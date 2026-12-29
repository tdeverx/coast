# Reading conversations on v0.6

These are local comparisons between two implementations of the new read path. Version 0.6 has no equivalent endpoint. The measurements used PostgreSQL 19, Bun 1.4.5, one reader, ten accepted friends, one film, invented comments and no providers.

## Permission checks

Create 30, 300 and 1,200 root comments, spread evenly over the friends and one second apart. Run `ANALYZE social_words` each time. Read the title preview, first page of comments and first page of Friends five times each. Check that the preview has three lines and the other reads return up to 60. The table gives median elapsed milliseconds for the service call, including the viewer's feature checks and, for Friends, title cards.

| Comments | Title, first → revised | Conversation, first → revised | Friends, first → revised |
| ---: | ---: | ---: | ---: |
| 30 | 32.84 → 13.82 | 33.41 → 13.41 | 38.03 → 15.61 |
| 300 | 285.45 → 13.45 | 286.27 → 15.04 | 292.31 → 15.69 |
| 1,200 | 1,133.90 → 14.33 | 1,145.27 → 17.25 | 1,131.26 → 16.19 |

`social_word_visible` depends on the reader, writer, kind of message and category. The first query asked once for every message. The revised query computes the ten distinct decisions in this case, scoped to one statement. Replies and reactions use the same grouping with their own writers. No decisions survive a request.

After that change a 1,200-line conversation still took around 45 ms. `EXPLAIN (ANALYZE, BUFFERS)` showed a nested loop discarding 1,438,800 pairs as it rejoined each line to its root for sorting. Keeping the root coordinates with the line removed that join. The query still checks the place, limits the page and only then loads the allowed bodies. The revised timings include retained viewing history and current rewatch positions.

The samples exercise a busy title with repeat writers. They do not establish the cost for thousands of different writers, very long series or a cold database. The tests in `social-words-db.test.ts` also exercise replies, reactions, mixed hidden and visible pages and the actual HTTP response.

## Finding reactions

A temporary copy of the old reactions table contained 10,000 reactions on 2,000 targets. Selecting 30 targets returned 150 rows. With the original indexes the sequential scan discarded 9,850 rows and touched 104 local blocks. A composite index on target kind and ID changed it to a bitmap heap scan with 40 local hits. After one warm-up, the median execution time of three plans fell from 0.579 ms to 0.063 ms. The new index also supports cleanup when a conversation disappears. Write throughput was not measured.
