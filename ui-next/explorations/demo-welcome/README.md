# Welcome back and Backstage

Two parts of Coast on the everyday demo's frame, three takes each. Made-up data; `src/` is untouched.

Run: `EXPLORATION=demo-welcome bun run --bun vite --config ui-next/explorations/vite.config.mjs`
Open a take with `#briefing`, `#stories`, `#both`, `#hub`, `#site` or `#unfold`. Add `?bare` to hide the take switch.

- `stories.ts`: what happened while you were away, one list told three ways.
- `stage.svelte.ts`: the everyday state (`Coast`) plus the welcome and the server. Backstage shows only for whoever runs the server.
- `welcome/`: Briefing (sentences), Stories (one to a screen, with or without a cover), Says, Do, and Missed, the row left in the hub when it is skipped.
- `back/`: Short (in the hub), BackPage (full page), BackPlaces (the left sidebar in the Site take), ServerRow, and the pieces they share.
- New general parts, with nothing from Coast in them: `system/Reel.svelte` (one thing at a time, swiped) and `system/Pipe.svelte` (an amount shared out between pictures).
