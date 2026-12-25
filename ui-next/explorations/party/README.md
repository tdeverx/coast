# Party

The second demo: watching together. Built on the everyday demo's frame (`../demo`), so its places, search, pill, slim bar and pages are used as they are. No live data; `src/` is untouched.

Run: `EXPLORATION=party bun run --bun vite --config ui-next/explorations/vite.config.mjs`
Add `#full` or `#mini` for a sidebar. The sliders button beside them fills the party up to 13.

## What Taylor picked (25 December)
- An invite is a small row like every other cell. A party you said yes to is a tall card that stands out, and its "Can’t go" is tinted red like Leave (`Planned.svelte`).
- In a party there is no big card: header, everyone's heads, then one usual bar with See more and a small red Leave; pressing the bar is See more too. The film's picture behind the heads fades from the top right corner to the bottom left. No reactions or up next. In the full sidebar the usual rows follow.
- Mini sidebar: the same in a glass panel beside the strip, only as tall as the party.
- See more changes the sidebar's page, the way Activity and Settings do (`More.svelte`): heads, the bar, reactions, up next and asking people in. In the mini sidebar that happens inside the panel; it never opens the full sidebar. The panel's first page has no header, title or back button; a press outside or Escape closes it. There is no full page.

The first takes (Soft edge, Panel, Whole screen) and the page of everyone are in this folder's history. `Circles.svelte` can still draw that page's ring (`room`); nothing asks for it.

## Where things are
- `Side.svelte`: the pill and sidebar as one shape, and the picture that travels with it. Drag it to the right to put it back in the pill.
- `Cell.svelte`: the bar, invited or joined. `Home.svelte`: what is under it. `Circles.svelte`: who the circles are.
- `party.svelte.ts`: who is in, who is asked, which take. Extends the everyday demo's `Coast`.
- General, nothing from Coast in them: `system/Grown.svelte` (glass that can be any size), `system/Drift.svelte` and `system/drift.ts` (circles that settle).

## Not in Coast today
Reactions during a party, and a start time on an invite.
