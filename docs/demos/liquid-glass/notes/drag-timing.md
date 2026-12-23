## Drag timing

The lens keeps the upstream 200 × 120 dimensions, pointer capture, drag limits and double-click reset. The Coast screenshot is the default backdrop. Dunes (`photo-day.webp`) is from the pinned upstream site.

The lab eases finish, appearance and manual optics changes over a short interval (skipped with reduced motion). The lens position still tracks drag directly, and the shadow canvas stays the same size across stock finishes. The measurements below are historical. The original worker-timing comparison was retired from the material page.

The lens page and `?view=components` mount separate scenes on separate page loads, so the lens does not share a test run with all of the other examples. On the Mini, same-artwork replays using an unmodified upstream React `SurfaceDemo` and the isolated Svelte lens measured the following input-to-worker-acknowledgement times:

| Browser | Upstream median / p90 | Svelte median / p90 |
| --- | --- | --- |
| WebKit | 7 / 12 ms | 7 / 11 ms |
| Firefox | 3 / 5 ms | 3 / 5 ms |

Two replays per version. The test measures worker acknowledgement, not the browser's eventual screen pixels or other devices, so it does not settle device-specific reports of visible lag.

For the material page itself, the production preview was replayed against the deployed Surface demo in Firefox and WebKit on the Mini. The historical Regular profiles matched. For a clear-to-clear comparison, the deployed Surface was loaded in a test browser with only its surface's material prop set to clear. All 136 moving pointer updates in each Firefox clear replay reached the worker with the expected geometry; median input-to-reply was 2 ms on both. WebKit clear measured 6.5 ms for the reference and 8 ms for the preview (p90 14 and 15 ms). These are worker replies, not screen presentation. Clear's adaptive dimming differed at rest in Firefox, and the screen recordings did not establish clear-glass parity. The renderer was not modified to make that test pass.

A separate WebKit replay compared displayed moving-lens pixels with settled samples of the same Coast screenshot and tuned nothing (adaptive dimming was disabled for the measurement). The enlarged preview reproduced the reported symptom: 8 of 62 sampled horizontal moving frames matched the picture from 8–16 pixels earlier in the drag better than the current position. The rest-position control did not show a directional offset. Taylor also saw this symptom in a temporary local copy of the deployed React demo with only its draggable lens set to clear. These are reproduction results, not a timing fix or a frame-rate estimate.

### Synchronized preview

The single draggable lens now defaults to direct WebGL2 on the page, with the same shader, capture logic, and optics. Transform-only movement is measured and its pixels are put on the visible canvas in the same task. The original worker comparison is retired; the gallery still uses upstream worker timing. No Coast app routes use either preview mode.

For the same vertical shake at 1× scale with adaptive tone disabled for comparison, a WebKit tab recording showed 10/112 clearly stale image matches on the stock worker, 66/110 on the experimental async bitmap worker, and 0/122 with the direct renderer. The direct Firefox run had 0/264. In both the stock and direct WebKit recordings the visible lens-to-pointer offset was 0 px at the 90th percentile of sampled motion. These counts reflect the captured test, not proof of zero delay on every device or with more surfaces. The experimental async bitmap variant was removed; it did not solve the split timing. The local baseline is commit `44a2e95d`.

The direct preview was also checked with adaptive tone on: no strong stale-image matches in 123 sampled WebKit motion frames. In separate settled-image checks with adaptive tone off, stock vs. direct averaged less than 0.04/255 RGB-channel difference in both Clear and Regular. The Codex in-app preview was checked for canvas output and drag; the frame-count comparison was recorded in WebKit and Firefox, not in the Codex tab.
