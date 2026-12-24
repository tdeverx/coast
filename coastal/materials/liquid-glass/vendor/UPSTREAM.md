# Liquid Glass upstream

Source: https://github.com/unzoid/liquid-glass/tree/45812e579ebe84c152bc7b1c9d90aaf96fe2ab02/packages/liquid-glass

Pinned commit: `45812e579ebe84c152bc7b1c9d90aaf96fe2ab02`. This local fork includes the framework-neutral public API, capture, optics, motion, renderer, workers, and shaders only. The React bindings and demo site are not runtime dependencies. The accompanying MIT license preserves upstream and third-party notices.

The Coast Svelte integration is one directory above. Its bounded drag and recenter are adapted from the upstream `SurfaceDemo` in `apps/site/src/demos/catalog.tsx`.

Coast adjustments: removed an unused scene import and scoped the worker's type declaration to avoid changing Coast's global DOM types. The isolated material lab can opt into local optical overrides; absent those overrides, upstream presets and frame scheduling are unchanged.

Changes made for the kit, each marked `Coast:` in the code. With the lab's settings the glass itself looks the same as in the lab (at most five steps of 255 in a colour, checked over the same pictures). What does look different says so:

- A surface without a body (a `Plane`) no longer links a shader or takes a canvas the size of the screen. The first one used to hold the page for as long as the shader took to link. What stands on it is painted for the glass above it, which upstream leaves out.
- The page and its blurs are kept while something inside a surface scrolls (`DisplayList.pageScroll`). Before, any scrolling anywhere made all of them again.
- A progressive blur is mixed from several blurs. Each is now made only for the band that shows it (`render/progressive.ts`), not for the whole panel.
- The blurs of one progressive blur share one small texture (`FrostCache.ensureTogether`): three passes a frame instead of fifteen.
- What a motion writes is measured in the draw that wrote it (`note` in `scene/scene.ts`). Before, a pressed button saw its own movement as a change, drew again at once, moved again, and kept the page still for over a second. This happened to anything pressable in a scene with `presentation: 'direct'`.
- A progressive blur can let its opacity fall off towards a side, on its own curve (`progressiveFalloff`). Without it nothing changes.
- `syncScroll` takes the page itself as well as a scroller in it, and the page's scroll event does not draw the same place again.
- A scroller tells which surface it stands in (`Scroller.owner`). Upstream guessed it from the content, and a surface that held nothing but a list was taken to move along with it: glass above showed the list as it stood before scrolling.
- Glass over other glass shows what scrolls or changes on the lower one in the same picture. Upstream lets it wait up to 0.4 seconds, unless the lower glass itself moves by more than half its blur (`HIDDEN_SHIFT`, now a twentieth).
- The page is drawn past the edges of the screen, as far as the widest blur reaches (`past` in `render/renderer.ts`, at most 96 px, and to the sides only when the page scrolls that way), and past the end of the page its last row or column goes on (`repeatPast`). Upstream stops at the screen and repeats what stands on its very edge, so a blur there jumped when something left. This one does change the look, within a blur's reach of the edges.
- A single reading of what is behind clear glass is heard again until it settles (`takeReadings` in `scene/scene.ts`). Upstream averages it once and waits for the next, so the text could stay in the wrong colour. This does change the look of clear glass over something bright and even: it settles on dark text without dimming, where the lab can stay dimmed.
- Glass lifts a little under a pointer and stays up through a press (`hover` in `motion/press.ts`, `raise` in `motion/lens.ts`), and a tab bar marks the choice a pointer is over. Upstream does neither.
- A box on the page with a continuous corner (`corner-shape: superellipse()`) is shown with one (`continuousBox` in `render/shaders/items.frag.glsl`). A negative radius stands for it. Upstream draws every box with circular corners.
- The alpha of a bar's `selectionColor` is how much of the ink its labels have at rest, and the chosen one is drawn with all of it (`labelOver` in `render/shaders/glass.frag.glsl`). Upstream only changes the colour. With an alpha of 1 it is the same.
- Glass that changes size takes its new box in the same picture (`onPresented` in `scene/scene.ts`, only with `presentation: 'direct'`). Upstream waits for the next one, so growing glass trailed its content by a frame.
- A segment can have an ink per choice, each up to where it ends (`selectionInks`), so a word is only ever in its own colour. Without them there is the one `selectionColor`.
- The clear glass over a choice can take a tint, under the words (`lensTint`). Without one it is clear.
- The clear glass of a segment is a proportion of its bar (`overBar`) and comes to rest without a second swing (`calm`).
- The lift under a pointer goes up and comes down at paces of its own (`press.raise`, `press.drop` in `motion/constants.ts`), and glass can be knocked from outside (`nudge` in `motion/press.ts`).
- `scene/styles.ts` only has the rules of what the kit has. Upstream's own buttons, fields, menus, dialogs, tabs and pickers are gone from it, and so is the look it gave glass without a renderer: the kit has its own.
- What stands on glass keeps the place it was read at when only its paint order changes (`reordered` in `protocol.ts`). Upstream ties it to where its glass is by then, so a shade read halfway through a slide stayed that far off once something new was painted elsewhere: a bright strip along the side.
- With `presentation: 'direct'` the shaders the page may need next are linked after its first picture (`warm` in `render/direct.ts`), and each then draws one pixel (`rehearse` in `render/glass.ts`), since a driver makes the code for its card only at the first draw. The next waits until the one before is done, or together they held the page for half a second. The first picture waits until its own shaders have been through this too (`prepared`), and the meter behind glass asks nothing of the card meanwhile (`held` in `render/measure.ts`). Upstream links ahead in its worker only and never draws ahead, so the first hub to open held the page.
- Surfaces next to each other on the same surface share a level (`isBeside` in `render/renderer.ts`, `within` on a `SurfaceFrame`). Upstream puts each one that is closer to the last than its frost reaches a level higher, with a backdrop of its own as big as the screen, so a list of eleven rows took eleven. This does change the look a little: the top edge of a row no longer reflects the row above it.
- An icon on glass that bounces keeps the picture of it at its own size and is drawn stretched (`svg` in `capture/walk.ts`). Upstream makes a new picture for every size it passes, which held Safari's engine for over a second each time the hub opened.
- Motion takes one step for each picture on the screen, however often the glass is drawn for it (`steppedFor` in `scene/pacer.ts`). Upstream takes one with every draw. A step changes sizes, what follows a size changes the page again, and that asked for the next draw: up to thirteen for one picture while the hub opened.
- `hoverStyles: false` stops reading an element again when a pointer enters or leaves it (`capture/index.ts`). Upstream does it for `:hover` in CSS, which the kit refuses, and paid for it with every row that scrolled past under a pointer.
