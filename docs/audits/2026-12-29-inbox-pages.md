# Reading a page of Activity

`notificationInbox` used the same visible history for counting unread notices and picking a page. PostgreSQL checked every read notice against the current audience, even when only the newest 60 would be shown. For replies this includes the answer, the message it answers, the original conversation and their current permissions.

Count every visible unread notice, even when it is newer than the cursor. Of the read notices, at most the first 61 visible ones below the cursor can contribute to this page, including the lookahead. Read those two disjoint groups from the same filtered relation in one statement. Merge them in descending timestamp and ID order and apply the cursor to the combined results. The outer join still gives the count and snapshot for an empty page. No permission decision is reused across requests.

## Local comparison

Compare the query on `ef51127a` with the revised query using Bun 1.4.5 and PostgreSQL 19. Use two synthetic friends, a movie, a comment and one reply per notice, with creation times one minute apart. Analyze the notifications table. Compare all read, the newest three unread, all unread and a disabled sender. The cursor cases use the last item of the first 60. Alternate the two implementations in the same process in the order original, revised, revised, original, four times. Discard the first cycle. Times are median service call milliseconds for the six remaining calls per implementation. All returned fields matched apart from the statement time.

| Notices | Unread | Page | Before | After |
| ---: | ---: | --- | ---: | ---: |
| 0 | 0 | First | 1.31 | 1.66 |
| 10 | 3 | First | 35.50 | 35.63 |
| 100 | 0 | First | 252.59 | 158.99 |
| 100 | 3 | First | 247.02 | 168.69 |
| 100 | 3 | Next | 248.19 | 114.31 |
| 100 | 100 | First | 248.62 | 248.73 |
| 300 | 0 | First | 715.85 | 158.99 |
| 300 | 3 | First | 835.70 | 183.43 |
| 300 | 3 | Next | 730.04 | 168.80 |
| 300 | 3 | Unread only | 18.96 | 19.26 |
| 300 | 300 | First | 722.66 | 731.37 |
| 300 | 300 | Unread only | 741.64 | 739.11 |
| 300 | 0 visible | Disabled sender | 183.84 | 185.68 |

The gain comes from skipping older read history. An empty inbox took 0.35 ms longer here. The all-unread and disabled-sender cases still require all the visibility checks. In the 300-unread first-page case the ranges overlapped at 713–750 ms and 713–795 ms.

A database test walks three pages plus the empty page after them. It checks exact order, page lengths, unread totals and the unread filter with a cursor. A further 65 newer reply notices whose answers no longer exist must take up no room. The same test passes before and after the change.
