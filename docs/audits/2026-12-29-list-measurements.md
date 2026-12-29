# Measuring rows as they shrink

A movie conversation in Safari 27.2 reported deferred ResizeObserver notifications when a bubble changed height to show its actions. The trace showed the row shrinking, then the surrounding list shrinking to the measured height a frame later. `Lazy` observed both the full-width rows and the list whose minimum height it sets from those rows.

## Isolating the cause

Use a local movie page with invented comments. In a 1,324 × 670 viewport at 2×, open Comments, show the actions on the same comment, choose Reply and cancel. Repeat the action sequence three times. Count resize loop errors between each click on the bubble and 680 ms later. Repeat with only the content-box observation of that list omitted in the test harness. Leave the normal error handler and all other measurements in place.

| Browser | Warnings during the three openings | With that one observation omitted |
| --- | ---: | ---: |
| Chrome 160 | 61 | 0 |
| Firefox 162 | 33 | 0 |
| WebKit 27.2 | 41 | 0 |

Simply dropping that observation missed a width change when the list was empty. Going from 502 to 215 px while empty, refilling with seven rows and then extending to 150 changed the estimated height in Chrome from 18,434 to 18,854 px. The final change follows the list itself while empty. When rows are mounted they each span its width, so the existing row observations carry width changes as well. The scroller is still observed throughout.

## Checking the shared list

Compare `43174d24` with the revised `Lazy` in a Coastal frame. Use a 580 × 360 scroller and rows with a repeating pattern of two through five short sentences in 16 px Arial, 20 px line height. Animate the third row's bottom padding from 70 to 0 px and back over 320 ms. Include width changes independent of the scroller, emptying and refilling, 150 rows, focus held during scrolling, scrolling to the bottom, `show` for item 75, scroller height changes and replacement keys.

All 25 settled states in each browser matched in measured row geometry, list width and height, scroll position, focused key and reported top item. Each run asked for more 53 times. Across that sequence the browser reported 25 resize loop warnings before and three after in each of the three engines. Calls to `onlaid` fell from 99 to 87 in Chrome and WebKit, and from 98 to 87 in Firefox. Other resize sequences can still defer notifications. This check makes no frame rate claim.
