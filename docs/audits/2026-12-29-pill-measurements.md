# Reserving room for the resting pill

On `ae1e9586` the resting pill first learned its width from a ResizeObserver callback. Adding or taking away the unread badge then changed the width reserved by the dock during resize delivery. The browser had to defer the resulting notification for the end of the bar. The resting pill now joins the kit's existing measurement batch on mount and when direct children come or go. Children in the batch are measured first. The size observer still follows later resizes, including changes inside an existing child.

## Local check

Mount `Frame` with a top `Dock`, a start button, a middle element as wide as the room reported by the dock and a `Player` with `Pill` and an avatar. Bind the player width to the room reserved at the end. When the count is positive, show a fitted `Swap` and `Badge`. Log window error events and ResizeObserver entries for the end of the dock without changing delivery.

At 390 and 1,365 pixels wide and 700 pixels high, switch the count through 0, 1, 0, 5, 100, 0 and 10. Also exercise no reserve, fixed reserves including 165.6 px, whole-width mode and a separate end piece that changes size. Compare 19 states in each browser and width. Each cell gives resize loop warnings before and after.

| Browser | Motion, 390 | Motion, 1,365 | Reduced motion, 390 | Reduced motion, 1,365 |
| --- | ---: | ---: | ---: | ---: |
| Chrome 160 | 6 → 0 | 6 → 0 | 8 → 2 | 8 → 2 |
| Firefox 162 | 6 → 0 | 6 → 0 | 9 → 2 | 9 → 3 |
| WebKit 27.2 | 6 → 0 | 6 → 0 | 8 → 2 | 8 → 2 |

Deliveries for the end of the dock fell from 17 to 15 in each run. With reduced motion, all 114 pairs matched in reported widths, element bounds and pixels in the top 130 px after 350 ms. Sampling during normal motion can catch different points of the transition. The separate player opening and closing check still kept the controls within 16 px of the moving pill at both widths.

In the production app, four alternating pairs per case in Chrome covered a movie at both widths, Friends on the phone and Discover on desktop. These included opening and closing search. The pill made about two to four more style reads per visit. Total page work varied in both directions. This change addresses the measured resize cycle. There is no consistent page-load speedup in those samples, and some other resizes still produce warnings.
