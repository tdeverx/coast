# The bar

The navigation, search and command bar on a page to try it on. Nothing here is in the live app.
It grew out of Chain, one of four takes (the other three are in the history of this branch, at 1ba1846).

- **At rest** it is a pill at the top left, right of the button for the pages, as high as a button and only as wide as the word Search in it. What you just did takes the place of that for a moment. `/` or Cmd/Ctrl+K opens it.
- **Open** it grows into a line made like the one of the chat, with a button to close it at its end. Nothing stands below it yet.
- **The pages** are behind a round button on the left edge of the screen: pressed, the button itself grows into Watch, Listen, Read and Play, their pages one step in (`Links.svelte`). Universes are found by name, and from the titles in them.
- **Back** to the page you came from is a round button that splits off on the left of that one, at the edge of the screen.
- **Typing** splits a panel off below the line. It finds pages, universes, titles, people and settings, then what is not in the library, with a link out.
- **Picking** goes one step further in: a title to what you can do with it, a friend to what you can do together. What you picked stands in the field, and typing then searches inside it.
- Arrows move the way the cells stand on screen. Left and right change a setting in place. Backspace and Escape go back one step.

`brain/` holds what the bar knows and does: it only says what kind of thing an item is and how much room it takes.
`SearchBar.svelte` turns what the brain knows into the kit's `Search`, `Tiles` and `Tile`. The start of a tile follows what the item is (icon, cover in its own shape, face), the end follows what it does (further in, out of Coast, a count, a switch, a slider, a row of choices).

Build: `bun run --bun vite build --config coast-next/search/vite.config.mjs`, into `coast-next/.preview-search`.
With no `COAST_LIBRARY` it uses made-up titles. `prepare.py` packs a real library **outside** the repo.
A real library is private: never commit it or a build made with it.

Every look comes from the kit. The switch, the slider and the choices are the kit's too.
Everything in the bar and the panel starts 16 from the glass (`--space-gap`) and every name in the same column: the field, the cells and the label at rest. Cells stand 4 (`--space-tight`) from the glass and from each other, like the kit's `Cells`.
What changes inside the glass comes in and out of focus. Only the glass itself changes size.
How the glass moves between closed and open is in the kit as well, in `Group`, with `Swap` for all content.
