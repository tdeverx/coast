# Toasts and notifications

One concept page on the demo base (`../demo`). Everyone and everything shown is made up; `src/` is untouched.

Run: `EXPLORATION=notify bun run --bun vite --config ui-next/explorations/vite.config.mjs`
Add `#pill`, `#deck` or `#caption` for a take, `?hub` to start with the hub open, `?quiet` so nothing arrives by itself, `?bare` to hide the panel.

- `note.svelte.ts`: one note. The same object is the toast, the hub row and the point on the timeline, so answering it anywhere answers it everywhere.
- `says.ts`: every kind of note, what is already there and what is coming.
- `talk.svelte.ts`: who gets to interrupt. `passes` is about something you just did and is never listed, `stays` is kept in Activity, `waits` is counted until you answer. While something plays, or you are busy, only `urgent` ones show; the rest become one line afterwards. With the hub open, notes go straight into it.
- `Row` is the contents, `NoteCell` puts it on artwork, `Swipe` lets you throw it. `Pill`, `Deck` and `Caption` only decide how it arrives.
- `Find` is search top left with navigation in it, `Watching` a stand-in for the player.
