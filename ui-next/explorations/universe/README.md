# Universe hubs

One page per story universe, drawn thirteen ways, in three rounds. Marvel, DC and Star Wars run on the same data shape, so another universe is only another entry in `library.mjs`.

Run: `EXPLORATION=universe bun run --bun vite --config ui-next/explorations/vite.config.mjs`. Open at `#marvel-atlas`, `#marvel-thread`, `#marvel-strands`, `#dc-orbit`, `#star-wars-board` and so on; `?bare` hides the switch.

- `library.mjs`: titles, strands (continuities), parts (phases or eras), routes, crossings. Orders, dates and importance follow Watch Order (watchlist.wxlter.dev). Not in their data, so written here by hand: crossings, "set in", and Marvel's own list from May 2025 on. What you have seen, friends and what is missing are made up.
- `scenes.mjs`, `make-art.mjs`: stand-in artwork, one scene per title. No real posters. `NODE_PATH=$(npm root -g) node make-art.mjs [ids]`
- `verse.svelte.ts`: `Verse` is one universe and how you are looking at it (order, how much, route, strand). Every take reads only this.
- Round three, `three/`: no Coast style on purpose, each take answers one question and has its own look. `Atlas` (how does it connect: `chart.ts` turns titles into land), `Cut` (what do I watch in the time I have), `Cast` (who was where, and who never met), `Split` (what is happening in every universe now). `lore.ts` holds lengths, reasons and who is in what, all by hand from memory and not checked. Fonts are under the SIL Open Font License. They share only the data.
- Round two, whole pages with the timeline running through them: `takes/Thread` (the page is the timeline), `takes/Rail` (a timeline under the hero steers the page), `takes/Shelves` (hero and shelves joined by one line). They share Lead, Paths (the one watch order choice, `Verse.path`), Row, Doors and Line in `parts/`, one colour per page and no strand key.
- Round one: Strands, Orbit, Chapters, Flow, Stacks, Board.
- `parts/`: Find (search with navigation and universes), Sheet and TitlePage (both use Place, where a title sits), Lens, Works (routes, coming up, friends, under every round one take but Board).

To publish: `EXPLORATION=universe bun run --bun vite build --config ui-next/explorations/vite.config.mjs --assetsInlineLimit 10000000`. The artwork ends up inside one script per universe.
