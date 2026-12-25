# When there is nothing to show

What Coast shows while a page loads, when it is empty, when one row or the whole page fails, when Jellyfin is down, when you are offline, when an address leads nowhere, and when a page has not been built yet. Everything shown is made up; `src/` is untouched.

Run: `EXPLORATION=states bun run --bun vite --config ui-next/explorations/vite.config.mjs`
`#sky-jellyfin` opens a take and a state (`sky`, `colour`, `last`; ids in `states.svelte.ts`). `?hold` keeps loading from finishing, `?hub` opens the hub, `?bare` hides the switch.

- The rule: a state is a hero, a row or a card like any other, in the same place, with the same words in every take. Only what stands where the picture would be differs.
- `system/states/`: `Sky` (the sea, drawn in WebGL from a `Mood`; a plain gradient without it, still under reduced motion), `Slots` (places where things go), `StateRow` (a state in a row's space). Nothing from Coast in them.
- `system/hero/Stand.svelte` gained `scene` (something drawn instead of a picture) and `full` (the whole window).
- `states.svelte.ts` holds the words and what trying again does. Failed and Jellyfin need two tries here, so both answers can be seen.
- `Search.svelte` is the agreed frame: search top left with the way round Coast inside it, no left sidebar.
- Colour needs Coast to store a colour with each title. Last seen needs it to keep a copy of the last page on the device.
