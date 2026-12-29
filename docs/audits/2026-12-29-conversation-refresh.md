# Keeping a conversation open during writes

Compare `a4e103b8` with the revised client using a production build, PostgreSQL 19, Google Chrome for Testing at 1365 × 860 and synthetic users. Count all requests started after each action, including cancelled requests. A layout read and the write itself are separate from the title and comment reads below.

## Review editor

Open a movie, wait for the comments row, open the review editor and change the stars three times, waiting for each change to settle. Submit review text without changing the stars. Delete only the text and check that the stars remain.

| Action | Title reads before | Title reads after |
| --- | ---: | ---: |
| Each star change | 4 | 1 |
| Submit text | 4 | 1 |
| Delete text | 4 | 1 |

Two surfaces needed the same answer. They now share an unfinished request only while the viewer, title and content revision match. The last departing reader cancels the request. Completed results are never reused.

A second source of duplication was invalidating the client before the layout supplied the new revision. The client now waits for the layout and only wakes views whose signatures stayed unchanged. This matters when writing words leaves the stars untouched. A view watching both Social and tracking already learned about the change through Social. A view watching just tracking still receives its usual fallback.

## Long conversation

Use a completed movie with 128 earlier comments, scroll to the last line and post a comment at the end. Observe the list's `aria-setsize` and check the text of the mounted lines after the write.

| Observation | Before | After |
| --- | --- | --- |
| Title reads | 2 | 1 |
| Comments reads | 4 | 1 |
| List sizes during refresh | 128 → 60 → 120 → 60 → 120 | 128 → 129 |
| Last mounted line | 66 | 129 |

The sidebar now refreshes the pages already read before publishing their replacement together. The usual limit is 60 messages per page. A refresh uses the existing three-page bound per request and stops if the conversation has shortened. Each request checks current access and progress. A 182-line database fixture also checks overlapping ranges, an uneven final page and a profile that becomes private. The counts above are for three visited pages, not an estimate for arbitrary lengths.
