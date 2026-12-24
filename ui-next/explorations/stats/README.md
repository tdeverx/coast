# Stats and calendar

Demo 3: the wall of widgets beside the hub, the full stats page, and the calendar. It stands on the shared demo frame (`../demo`), which it does not change.

Run: `EXPLORATION=stats bun run --bun vite --config ui-next/explorations/vite.config.mjs`
`#filled`, `#bare` or `#sheet` picks a take, `?board` makes the sidebar out of widgets, `?closed` starts with the hub shut.

## The family
`kit/` is general and knows nothing about Coast. `Piece` is the only thing that may surround a chart, and it decides four things for all of them:
- One sentence replaces the heading, the number and the note. What you touch changes the sentence, and its last words are the control when there is more than one way to ask.
- The rest of the box is the chart. Fields of marks run to the edges; round things sit in a corner with the words beside them. `whole` says a chart may not be cropped.
- Marks are warm white. Colour comes only from artwork.
- At rest they all share one exposure; the one you point at comes up to full light.

The takes differ in one place, `kit/surround.ts`: a glass each, no glass, or one sheet for all.

`Wall` keeps every row flush whatever the widths and order. Hold a widget to move it, or edit to add, remove and pull it wider. The arrow keys on a widget's handle do the same.

## Coast's side
- `wall.svelte.ts`: state. `look` is the day every widget turns to. `dashing` is the rule for when the wall shows: beside the hub, never between two sidebars, never over a page you opened on purpose.
- `parts/time.ts`: one row per day for the year, shared by everything, so no two numbers can disagree. `parts/facts.ts` is what each chart says and its plain table.
- `art/coin-*.webp`: the live app's own coin, rendered once with `renderers/awards`.
- The episode pictures are stand-ins for real stills.
