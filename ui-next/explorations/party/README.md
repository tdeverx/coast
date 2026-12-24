# Party

The second demo: watching together. Built on the everyday demo's frame (`../demo`), so its places, search, pill, slim bar and pages are used as they are. No live data; `src/` is untouched.

Run: `EXPLORATION=party bun run --bun vite --config ui-next/explorations/vite.config.mjs`
Add `#edge`, `#panel` or `#whole` for a take. The sliders button beside the takes mixes them, and fills the party up to 13.

## The takes
| | The pill grows into | Everyone is | The invite is |
|---|---|---|---|
| Soft edge | the usual sidebar | a page | a picture tile |
| Panel | a floating panel of the pill's glass | in the sidebar | a row |
| Whole screen | the usual sidebar, then the screen | the screen | a picture tile |

The same in all three: one picture of the film travels from the pill to the invite to the top of the sidebar, and the cell under the header keeps its place when Join becomes Leave.

## Where things are
- `Side.svelte`: the pill, sidebar and whole screen as one shape, and the picture that travels with it. Drag it to the right to put it back in the pill.
- `Cell.svelte`: invited or joined. `Home.svelte`: what is under it. `Everyone.svelte`: the room. `Circles.svelte`: who the circles are.
- `party.svelte.ts`: who is in, who is asked, which take. Extends the everyday demo's `Coast`.
- General, nothing from Coast in them: `system/Grown.svelte` (glass that can be any size), `system/Drift.svelte` and `system/drift.ts` (circles that settle).

## Not in Coast today
Reactions during a party, and a start time on an invite.
