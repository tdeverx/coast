# The new front end

Built on [Coastal](../coastal/README.md) and nothing else. Not connected to the live app. All titles are made up.

- `for-you/`: the core structure of For You. Bones only.
- `for-you/review/`: a panel for trying it, which switches layers on and off and lists every value. Not part of the page.
- `notes/`: the pill, Caption, and all 22 kinds of notes as rows, on a page of their own. Its `vite.config.mjs` says how to run it.
- `hub/`: the top of the hub, with who you are, switching, and the buttons that break off from the pill. Its `vite.config.mjs` says how to run it.
- `hub-rows/`: the first rows under the hub's header: party, requests, Backstage. Its `vite.config.mjs` says how to run it.
- `pieces/`: the button, the segments and the cells in every state, beside the hub that uses them. Its `vite.config.mjs` says how to run it.
- `physics/`: every size of glass with one switch between the physics of today and three that could replace them, to choose from. The kit is not changed for it. Its `vite.config.mjs` says how to run it.
- `player/`: the small player, which opens out from behind the pill and keeps it in its corner. Its `vite.config.mjs` says how to run it.
- `settings/`: the few settings in the hub, behind its settings button. `list.svelte.ts` is the one list of them, for everything that shows a setting. Its `vite.config.mjs` says how to run it.
- `activity/`: the hub open on Activity, with a button that makes things happen. Its `vite.config.mjs` says how to run it.
- `space/`: every way a line can start and end, together. `m` draws every distance. `compare.html` flips between two builds of it. Its `vite.config.mjs` says how to run it.
- `shimmer/`: the shimmer in every place it is for, on its own page. Its `vite.config.mjs` says how to run it.

    bun run --bun vite --config coast-next/vite.config.mjs          # try it, port 4370
    bun run --bun vite build --config coast-next/vite.config.mjs    # static copy in coast-next/.preview

Pages only arrange pieces. `cd coastal && bun run check` fails on any styling here.
