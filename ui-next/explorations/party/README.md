# Party

The second demo: watching together. Built on the everyday demo's frame (`../demo`), so its places, search, pill, slim bar and pages are used as they are. No live data; `src/` is untouched.

Run: `EXPLORATION=party bun run --bun vite --config ui-next/explorations/vite.config.mjs`
Add `#full` or `#mini` for a sidebar. The sliders button beside them fills the party up to 13.

## What Taylor picked (25 December)
- An invite is a small row like every other cell. In a party, or going to a planned one, it is the big picture cell. (A planned party is not in this demo.)
- Full sidebar: header, party cell, everyone as circles, See more, then the usual sidebar. No reactions or up next.
- Mini sidebar: the same in a glass panel beside the strip, only as tall as the party.
- See more opens the same thing as a page, with more on it.

The three first takes (Soft edge, Panel, Whole screen) are in this folder's history. `whole` in `Side.svelte` and `Everyone.svelte` is left from the last one and nothing opens it.

## Where things are
- `Side.svelte`: the pill, sidebar and whole screen as one shape, and the picture that travels with it. Drag it to the right to put it back in the pill.
- `Cell.svelte`: invited or joined. `Home.svelte`: what is under it. `Everyone.svelte`: the room. `Circles.svelte`: who the circles are.
- `party.svelte.ts`: who is in, who is asked, which take. Extends the everyday demo's `Coast`.
- General, nothing from Coast in them: `system/Grown.svelte` (glass that can be any size), `system/Drift.svelte` and `system/drift.ts` (circles that settle).

## Not in Coast today
Reactions during a party, and a start time on an invite.
