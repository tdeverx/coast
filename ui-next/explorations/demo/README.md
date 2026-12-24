# Demos

Joined-up demos made from the concepts that were liked. This folder is the first, Everyday Coast, and the frame the others reuse. Everyone and everything shown is made up; `src/` is untouched.

Run: `EXPLORATION=demo bun run --bun vite --config ui-next/explorations/vite.config.mjs`
Add `#rows`, `#tabs` or `#now` for a take, `?hub` or `?places` to start with a side open, `?bare` to hide the take switch, `?quiet` to hold the first notification back.

## Frame
- `App.svelte`: places on the left, hub on the right, search in the top middle, the live pill in the corner. Places floats over the page; only the hub takes room from it. One screen at a time on a phone.
- `coast.svelte.ts`: all state. `coast.app` and `coast.side` are the page trails of the app and the hub. `coast.open(page)` opens the hub at a page, `coast.full(page)` leaves it for the full page, `coast.say(toast)` speaks through the pill.
- `frame/`: Places, HubSide, Rail (the hub put away), Pill, Command, Picker, Controls (not part of Coast).
- `hub/`: the hub's pages. `Home` holds the three ways round. `Body` is shared with the full pages.
- `pages/`: full pages. `Shelf` lines up with the hero and runs under both sidebars.
- Pages lay out from `--page`, `--slide` (anything pushing from the left, 0 today), `--right` and `--room`.

## Page changes
Three, in `system/trail.svelte.ts`. Carry: you pressed a picture and it becomes the page. Push: one level deeper. Refocus: the same place for someone else, or another part of the site.

## Another demo on this frame
Copy `App.svelte`, `index.html` and `main.ts` into a new folder beside this one and import the rest from here. Add a page by giving it a kind in `coast.svelte.ts` and a case in `hub/HubPage.svelte` or `pages/AppPage.svelte`. Keep new general parts in `ui-next/system/`, with nothing from Coast in them.
- A demo can also bring its own parts without copying the hub: set `coast.parts` (`home`, `row`, `under`, `page`) and open `{ kind: 'extra', id, name }`. Extend `Coast` and override `faces`, `face` and `card` to put someone else on the dial.
