# Reading

The reader as it is in the new interface, on a page of its own: an e-book and a comic as 3D books, with everything that can be done with them in the pill.

- It is the real one: `src/next/reading` and the pill from `src/next/player`. `standin.svelte.ts` takes the place of what needs a server, so where you were is kept in this browser and nobody reads along.
- `App.svelte` has the two covers to open. `?book=moby-dick` starts with one open.
- Build, from the root: `bun --bun svelte-kit sync`, then `env -u COAST_LIBRARY bun run --bun vite build --config coast-next/reader/vite.config.mjs --assetsInlineLimit 10000000`. It lands in `coast-next/.preview-reader`.
- `book/` is Moby-Dick, in the public domain, with a cover and drawings made for this page, and a made-up comic.
