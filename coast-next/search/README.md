# The bar

The navigation, search and command bar on a page to try it on. Nothing here is in the live app.
It grew out of Chain, one of four takes (the other three are in the history of this branch, at 1ba1846).

- **At rest** it is a pill at the top left: a magnifying glass that never changes, the page you are on, and the place it is in under it. What you just did takes the first line for a moment. `/` or Cmd/Ctrl+K opens it.
- **Open** it grows where it stands, in the corner, and shows only Watch, Listen, Read and Play. Their pages are one step in. Universes are found by name, and from the titles in them.
- **Typing** finds pages, universes, titles, people and settings, then what is not in the library, with a link out.
- **Picking** goes one step further in: a title to what you can do with it, a friend to what you can do together. What you picked stands in the field, and typing then searches inside it.
- Arrows move the way the cells stand on screen. Left and right change a setting in place. Backspace and Escape go back one step.

`brain/` holds what the bar knows and does: it only says what kind of thing an item is and how much room it takes.
`pieces/Cell.svelte` is the one cell everything is drawn with. The start of it follows what the item is (icon, cover in its own shape, face), the end follows what it does (further in, out of Coast, a count, a switch, a slider, a row of choices).

Build: `bun run --bun vite build --config coast-next/search/vite.config.mjs`, into `coast-next/.preview-search`.
With no `COAST_LIBRARY` it uses made-up titles. `prepare.py` packs a real library **outside** the repo.
A real library is private: never commit it or a build made with it.

`pieces/` are drafts for the kit and use its tokens, corners, icons and answers only. `jelly/` holds the refactor's switch and slider, until the kit has its own.
Everything in the bar starts 16 from the glass (`--space-gap`) and every name in the same column: the field, the cells and the label at rest. Cells stand 4 (`--space-tight`) from the glass and from each other, like the kit's `Cells`.
What changes inside the glass comes in and out of focus. Only the glass itself changes size.
`pieces/motion.svelte.ts` only decides how wide the glass is between closed and open. Everything else that moves is the kit's, with `Swap` for all content.
