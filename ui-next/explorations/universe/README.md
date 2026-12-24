# Universe hubs

One page per story universe, drawn six ways. Marvel, DC and Star Wars run on the same data shape, so another universe is only another entry in `library.mjs`.

Run: `EXPLORATION=universe bun run --bun vite --config ui-next/explorations/vite.config.mjs`. Open at `#marvel-strands`, `#dc-orbit`, `#star-wars-board` and so on; `?bare` hides the switch.

- `library.mjs`: titles, strands (continuities), parts (phases or eras), routes, crossings. Orders, dates and importance follow Watch Order (watchlist.wxlter.dev). Not in their data, so written here by hand: crossings, "set in", and Marvel's own list from May 2025 on. What you have seen, friends and what is missing are made up.
- `scenes.mjs`, `make-art.mjs`: stand-in artwork, one scene per title. No real posters. `NODE_PATH=$(npm root -g) node make-art.mjs [ids]`
- `verse.svelte.ts`: `Verse` is one universe and how you are looking at it (order, how much, route, strand). Every take reads only this.
- `takes/`: Strands, Orbit, Chapters, Flow, Stacks, Board.
- `parts/`: Find (search with navigation and universes), Sheet and TitlePage (both use Place, where a title sits), Lens, Works (routes, coming up, friends, under every take but Board).

To publish: `EXPLORATION=universe bun run --bun vite build --config ui-next/explorations/vite.config.mjs --assetsInlineLimit 10000000`. The artwork ends up inside one script per universe.
