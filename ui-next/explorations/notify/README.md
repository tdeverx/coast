# Toasts and notifications

One concept page on the demo base (`../demo`). Everyone and everything shown is made up; `src/` is untouched.

Run: `EXPLORATION=notify bun run --bun vite --config ui-next/explorations/vite.config.mjs`
Add `#island`, `#glass`, `#pill` or `#caption` for a take, `?hub` to start with the hub open, `?quiet` so nothing arrives by itself, `?bare` to hide the panel.

- `note.svelte.ts`: one note. The same object is the toast, the hub row and the point on the timeline, so answering it anywhere answers it everywhere.
- `says.ts`: every kind of note, what is already there and what is coming.
- `talk.svelte.ts`: who gets to interrupt. `passes` is about something you just did and is never listed, `stays` is kept in Activity, `waits` is counted until you answer. While something plays, or you are busy, only `urgent` ones show; the rest become one line afterwards. With the hub open, notes go straight into it.
- `Row` is the contents, `NoteCell` puts it on artwork, `Swipe` lets you throw it. `Isle`, `Pill` and `Caption` only decide how it arrives.
- `Isle` is the pill that is always as big as what it holds, in black (`#island`) or glass (`#glass`). `Line` is one note in it, `Big` a party or an award, `Lead` the picture. The moving shape itself is `ui-next/system/Living.svelte` and holds anything: give it the size its contents want and it springs there.
- `Find` is search top left with navigation in it, `Watching` a stand-in for the player.
