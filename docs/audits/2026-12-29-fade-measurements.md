# Measuring fades only for the SVG filter

The ordinary late fade uses the CSS mask. Its reach element still sets the length other effects read. Previously the component also subscribed to the size of the reach and its parent, read three offsets and updated the dimensions of an SVG filter even when there was no filter. The shared rail changes the length of its fade when the list arrives. In WebKit the next size notification for that reach could be deferred and reported as a ResizeObserver loop.

## Local reproduction

On `28ccb56e` use synthetic data including 11 friends and a 1365 × 848 WebKit 27.2 page. Record ResizeObserver deliveries, target sizes and browser errors. Count calls to the measurement callback in `Fade`. Alternate the existing and proposed attachment conditions in one production build in the order original, revised, revised, original. Open the sidebar conversation on Friends and the movie, and scroll the rail on the other two pages. No SVG blur was active in these four cases.

| Page | Calls on the two original visits | Calls on the two revised visits | Visits with resize warning, original → revised |
| --- | ---: | ---: | ---: |
| Closed profile | 19, 19 | 0, 0 | 2 → 0 |
| Friends | 11, 11 | 0, 0 | 2 → 0 |
| Movie | 13, 13 | 0, 0 | 0 → 0 |
| Discover | 19, 19 | 0, 0 | 2 → 0 |

The rail, reach, page heights and number of mounted faces agreed at both checkpoints. Seven of eight screenshot pairs differed by at most one level per channel. One Discover capture also varied in the moving pill at the top right, as did the two controls compared to each other.

## Filter and material checks

In separate builds of the kit, compare eight successive states in Chrome, Firefox and WebKit. Start with a CSS mask, enable blur, resize the region and its reach, disable blur, change both dimensions while disabled, re-enable it, switch to plain material with blur, return to glass and finish with the mask. The filter dimensions, presence of the SVG, height of the reach and all pixels matched for all 24 comparisons.

The native Safari 27.2 check exercised Friends, a closed profile, a sealed review and posting, editing and deleting a comment on a movie. The first three pages no longer reported the warning in that run. One warning remained on the movie. This change does not suppress browser errors or move work to the next frame.
