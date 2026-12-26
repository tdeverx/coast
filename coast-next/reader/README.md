# The e-book reader, four takes

An e-book laid out into pages for the same 3D book that comics and PDFs open in. A concept to pick from: the live app does not use it.

- `App.svelte` is the page, `ways.ts` what each take is good and bad at, `reading.svelte.ts` the book being read. `?way=2` starts at a take, `?clean` hides what is only there to try things.
- The layout is in `src/lib/reading/pages` and needs no browser: `book.ts` reads and searches, `layout.ts` makes lines and pages, `draw.ts` prints them. A place is a chapter and a letter in it, so it stays when the text gets another size.
- Build, from the root: `bun --bun svelte-kit sync`, then `env -u COAST_LIBRARY bun run --bun vite build --config coast-next/reader/vite.config.mjs --assetsInlineLimit 10000000`. It lands in `coast-next/.preview-reader`.
- `book/` is Moby-Dick, in the public domain, and a cover drawn for this page. `fonts/` are open fonts, each with its licence.
