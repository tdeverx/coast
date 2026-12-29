# Reading answers after a comment is deleted

Deleting a comment can leave its place in use by other people's answers. The title needs the first visible answer in each such conversation. At `a4e103b8` the database checked its author's permissions separately for each deleted comment. The revised query first checks the audience for each original writer, then checks distinct answer writers within that audience. Profiles exclude deleted comments, and an edit or reaction already checks the selected message directly. Neither needs to find a substitute.

## Matched service reads

On PostgreSQL 19 and Bun 1.4.5, use one synthetic film, a reader and ten accepted friends. Create ordinary comments a second apart, alternating the ten authors. For the deletion cases replace those comments with the reader's erased roots and one surviving answer each from the same friend. Run `ANALYZE social_words` after each setup. Fetch the preview and the first page of comments through `conversation`. Check every result against the first with deep equality, including the counts and coordinates.

Alternate old, new, new, old in a single process. Discard the first cycle. The table shows elapsed milliseconds per service call, medians of eight samples per version for ordinary reads, six for 30 and 300 deletions and four for 1,200 deletions.

| Roots | Preview before | Preview after | Comments before | Comments after |
| --- | ---: | ---: | ---: | ---: |
| 0 | 5.73 | 5.27 | 6.05 | 6.11 |
| 30 | 15.60 | 15.73 | 15.66 | 15.54 |
| 1,200 | 16.66 | 16.82 | 19.03 | 19.09 |
| 30 deleted | 35.18 | 7.31 | 49.69 | 12.11 |
| 300 deleted | 315.68 | 10.03 | 316.41 | 12.88 |
| 1,200 deleted | 1,352.78 | 12.06 | 1,234.99 | 17.91 |

The stress case measures repeat authors with surviving replies. Ordinary reads showed little change. The samples do not estimate production traffic or a thread with many distinct writers.

## Title kind

The access check already resolves the work and its kind. Passing both into the shared progress query lets PostgreSQL discard unrelated sources. With 30 ordinary movie comments, `EXPLAIN (ANALYZE, BUFFERS)` on the grouped version before and after passing the kind showed 201 to 139 plan nodes for comments and 190 to 128 for the preview. Each had one scan apiece of `audiobooks`, `reading_progress`, `reading_history` and `games` before, and zero after. Mixed feeds still supply their set of titles. The database tests compare both progress paths across episodes, reading, audio, games and music, and check that a friend of only one writer cannot see the other writer's hidden conversation.
