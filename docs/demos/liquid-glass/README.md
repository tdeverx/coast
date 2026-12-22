# Liquid glass material lab

This is an isolated preview of the Coast Svelte material; no existing Coast UI uses it.

Run from the checkout with `node docs/demos/liquid-glass/serve.mjs`. The default is loopback port 4360. Set `COAST_MATERIAL_HOST` to a trusted LAN interface only to test on another device.

The gallery and original-timing lens use upstream's module-worker output and ES2023 target. The material uses the vendored upstream WebGL2 renderer, optical profiles, continuous/circular contours, frost and lighting. The optional centered drag stage ports the original pointer capture, transform-only movement, bounds and 420 ms double-click reset. The worker's CSS fallback is retained. Each independent capture region should own one `MaterialScene`, with `Material` children; no scene is created until client mount. Nothing from the upstream React package is required.

The renderer reconstructs the backdrop: support for an image does not imply pixel parity for arbitrary CSS effects, cross-origin media, or protected video. No Coast reflection, media player, or live route is wired up in this pass.

Advanced optics lets you tune rim width, bend, colour split, shine and shadow on the demo lens. Reset optics removes the overrides and restores the original profile for the selected material.

## Reference components

The entry point is `src/lib/ui/materials/liquid-glass/index.ts`. The existing Coast materials, component register, review workbench and app routes do not import it. Import a specific group directly if cherry-picking.

| Area | Svelte equivalents |
| --- | --- |
| Materials and foundations | Material/GlassSurface, MaterialScene/GlassScene, GlassGroup, GlassMorph, GlassHighlight |
| Controls | GlassButton, GlassSwitch, GlassSlider, GlassSegmented and items, GlassPageControl, GlassColorPicker |
| Bars and fields | GlassToolbar and its parts, GlassTabBar and tabs, GlassSearchField, GlassComposer, GlassNotice |
| Overlays | GlassMenu and submenus, GlassContextMenu, GlassSelect, GlassDialog, GlassActionSheet, GlassPopover, GlassCallout |

These are Svelte reference implementations, not a drop-in compatibility layer for upstream React props. The optics use the upstream shaders; native semantics, snippets, focus, and lifecycle are implemented on the Svelte side. Desktop comparisons cover the core appearance and interactions. Nested popups in a moving popover follow measured anchor positions instead of the React child-transform registry; physical iOS high-refresh timing remains unverified.

## Drag timing

The material page mirrors the upstream Surface stage: the scene root is the stage, Dunes is available as a matching CSS background while the Coast screenshot is the default, and the lens uses the original 200 × 120 dimensions and default adaptive optics. Dunes (`photo-day.webp`) is from the pinned upstream site alongside the vendored MIT source. The lens defaults to Clear; choose Regular in the material control or use `?material=regular` for the upstream Surface page's default.

The lens uses upstream SurfaceDemo timing: update the element's transform immediately; the renderer observes the move, reuses the capture, redraws in the worker, then the browser presents the new canvas. The previous canvas can move before its replacement is visible. The local fork leaves the original scheduler and shaders unchanged.

The lens page and `?view=components` mount separate scenes on separate page loads, so the lens does not share a test run with all of the other examples. On the Mini, same-artwork replays using an unmodified upstream React `SurfaceDemo` and the isolated Svelte lens measured the following input-to-worker-acknowledgement times:

| Browser | Upstream median / p90 | Svelte median / p90 |
| --- | --- | --- |
| WebKit | 7 / 12 ms | 7 / 11 ms |
| Firefox | 3 / 5 ms | 3 / 5 ms |

Two replays per version. The test measures worker acknowledgement, not the browser's eventual screen pixels or other devices, so it does not settle device-specific reports of visible lag.

For the material page itself, the production preview was replayed against the deployed Surface demo in Firefox and WebKit on the Mini. The regular profiles matched. For a clear-to-clear comparison, the deployed Surface was loaded in a test browser with only its surface's material prop set to clear. All 136 moving pointer updates in each Firefox clear replay reached the worker with the expected geometry; median input-to-reply was 2 ms on both. WebKit clear measured 6.5 ms for the reference and 8 ms for the preview (p90 14 and 15 ms). These are worker replies, not screen presentation. Clear's adaptive dimming differed at rest in Firefox, and the screen recordings did not establish clear-glass parity. The renderer was not modified to make that test pass.

A separate WebKit replay compared displayed moving-lens pixels with settled samples of the same Coast screenshot and tuned nothing (adaptive dimming was disabled for the measurement). The enlarged preview reproduced the reported symptom: 8 of 62 sampled horizontal moving frames matched the picture from 8–16 pixels earlier in the drag better than the current position. The rest-position control did not show a directional offset. Taylor also saw this symptom in a temporary local copy of the deployed React demo with only its draggable lens set to clear. These are reproduction results, not a timing fix or a frame-rate estimate.

### Synchronized preview

The single draggable lens now defaults to direct WebGL2 on the page, with the same shader, capture logic, and optics. Transform-only movement is measured and its pixels are put on the visible canvas in the same task. The original worker version is available with `?timing=stock`, and the gallery still uses upstream worker timing. No Coast app routes use either preview mode.

For the same vertical shake at 1× scale with adaptive tone disabled for comparison, a WebKit tab recording showed 10/112 clearly stale image matches on the stock worker, 66/110 on the experimental async bitmap worker, and 0/122 with the direct renderer. The direct Firefox run had 0/264. In both the stock and direct WebKit recordings the visible lens-to-pointer offset was 0 px at the 90th percentile of sampled motion. These counts reflect the captured test, not proof of zero delay on every device or with more surfaces. The experimental async bitmap variant was removed; it did not solve the split timing. The local baseline is commit `44a2e95d`.

The shipped default was also checked with adaptive tone on: no strong stale-image matches in 123 sampled WebKit motion frames. In separate settled-image checks with adaptive tone off, stock vs. direct averaged less than 0.04/255 RGB-channel difference in both Clear and Regular. The Codex in-app preview was checked for canvas output and drag; the frame-count comparison was recorded in WebKit and Firefox, not in the Codex tab.
