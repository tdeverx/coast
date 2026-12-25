# Party

The second demo: watching together. Built on the everyday demo's frame (`../demo`), so its places, search, pill, slim bar and pages are used as they are. No live data; `src/` is untouched.

Run: `EXPLORATION=party bun run --bun vite --config ui-next/explorations/vite.config.mjs`
Add `#full` or `#mini` for a sidebar. The sliders button beside them fills the party up to 13.

## What Taylor picked (25 December)
- An invite is a small row like every other cell. A party that is yours is a card with the film's picture, everyone in a line and the text under them (`Tall.svelte`): tall while you are in it, only as high as its content while it is planned. "Can’t go" is tinted red like Leave, and both keep their red under the pointer and when pressed (`Red.svelte`).
- In a party the full sidebar has that tall card under its header, with See more and a small red Leave; pressing the card is See more too. No picture across the top yet, no reactions or up next. The usual rows follow.
- Mini sidebar: the same in a glass panel beside the strip, only as tall as the party, with the heads as circles above the bar and the film's picture behind them.
- That picture, there and on See more, fades from the top right corner to the bottom left on the curve of the progressive blur, and lets a little through even where it is brightest. It stays in the corner while the page scrolls.
- See more changes the sidebar's page, the way Activity and Settings do (`More.svelte`): heads, the bar, reactions, up next and asking people in. In the mini sidebar that happens inside the panel; it never opens the full sidebar. The panel's first page has no header, title or back button; a press outside or Escape closes it. There is no full page.
- Pressing an invite or a planned party opens the same page, with that film's picture in the corner. Reactions and asking people in come once you are in. The rows and cards themselves stay as they are.
- One picture travels between pill, card and corner, everyone's faces travel between the card and their circles (`Flight.svelte`), and an invite grows into the tall card when you join.

The first takes (Soft edge, Panel, Whole screen) and the page of everyone are in this folder's history. `Circles.svelte` can still draw that page's ring (`room`); nothing asks for it.

## Where things are
- `Side.svelte`: the pill and sidebar as one shape, and the picture that travels with it. Drag it to the right to put it back in the pill.
- `Flight.svelte`: the faces on their way between two pages. `Planned.svelte`: a party you said yes to. `Cell.svelte`: the bar, invited or joined. `Home.svelte`: what is under it. `Circles.svelte`: who the circles are.
- `party.svelte.ts`: who is in, who is asked, which take. Extends the everyday demo's `Coast`.
- General, nothing from Coast in them: `system/Grown.svelte` (glass that can be any size), `system/Drift.svelte` and `system/drift.ts` (circles that settle).

## Not in Coast today
Reactions during a party, and a start time on an invite.
