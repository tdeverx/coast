# The bar, four takes

One page to try the navigation, search and command bar on. Nothing here is in the live app.
All four takes run on the same `brain/`: where you are, search, commands and keys. Only the looks differ.

- **Doors**: the places come down out of the bar as pictures, with their pages behind them. Results are doors too.
- **Line**: the bar breaks apart into the whole navigation on one line, and the page changes as you slide.
- **Marquee**: the whole screen is where you could go, in big words.
- **Chain**: pick a thing, then what to do with it, then with whom.

`/` or Cmd/Ctrl+K opens it. Arrows, Enter, Backspace and Escape do the rest.

Build: `bun run --bun vite build --config coast-next/search/vite.config.mjs`, into `coast-next/.preview-search`.
With no `COAST_LIBRARY` it uses made-up titles. `prepare.py` packs a real library **outside** the repo.
A real library is private: never commit it or a build made with it.

`pieces/` are drafts for the kit and use its tokens only. `jelly/` is the refactor's segmented control, waiting for the pill task.
`pieces/motion.svelte.ts` moves things inside the glass's own frame, so the two never drift apart.
