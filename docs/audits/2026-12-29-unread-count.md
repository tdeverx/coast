# Unread count on layout loads

The layout calls `notificationUnread` even when the reader never opens Activity. On `28ccb56e` the count used an aggregate filter after checking visibility on all notices, including read history. Pass the existing unread filter to the shared visibility query instead. The same access checks still run for every unread notice. The full inbox keeps read history and its own snapshot.

## Local measurement

Use PostgreSQL 19, Bun 1.4.5, two synthetic friends, one movie and one comment. Insert one reply and one notice per row with the same identities a real reply saves. Run `ANALYZE notifications`. Mark either all rows read, leave three unread, or leave all unread. Also disable the sender while all 100 rows are unread. Check the returned count on every call.

In one process, alternate original, revised, revised, original. Discard the first cycle. Each cell is the median elapsed time of the six remaining calls to the service in milliseconds.

| Reply notices | Unread | Returned | Before | After |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 0 | 0 | 1.02 | 1.01 |
| 10 | 0 | 0 | 25.54 | 1.20 |
| 10 | 3 | 3 | 24.73 | 8.16 |
| 100 | 0 | 0 | 234.29 | 1.22 |
| 100 | 3 | 3 | 234.81 | 8.40 |
| 100 | 100 | 100 | 245.63 | 247.84 |
| 100, sender disabled | 100 | 0 | 77.23 | 74.35 |
| 300 | 0 | 0 | 737.52 | 1.40 |
| 300 | 3 | 3 | 721.08 | 8.79 |

This removes work proportional to read history. All-unread backlogs still pay for each current visibility decision. These measurements cover the count only, and do not establish a full-page load time.
