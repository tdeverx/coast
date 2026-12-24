# Finishing something

What happens when an episode, season, film, album, book or game ends. Three takes on the same eleven endings. Everyone and everything shown is made up; `src/` is untouched.

Run: `EXPLORATION=finish bun run --bun vite --config ui-next/explorations/vite.config.mjs`
Open `#curtain-season` for a take and an ending. `?own` shows each award in its other shape, `?bare` hides the review pill. `[` and `]` change take.

- `flow.svelte.ts`: the end, an award if there is one, what's next, and off you go. Only an ordinary next episode or album starts by itself.
- `takes/`: Curtain (what's next is behind the credits), Already (it fills the screen, credits pull away), Along (the credits become a stop on the path).
- `awards/`: Coast's own award renderer, untouched. The coin is settled. The other shapes are ideas.
- `art/`: small pictures of the same awards. Remake them with `art/make-stills.mjs`.
- General pieces are in `ui-next/system/`: `Moment` (being given something), `Path` (a way with stops and people), `Stars`.
- Page changes use the demos' Push feel from `system/trail.svelte.ts`.
