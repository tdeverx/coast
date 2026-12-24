# One hero

`hero.ts` is the whole contract. A page fills these slots and picks a view; the hero never asks what kind of thing it was given.

| Slot | Rule |
| --- | --- |
| Artwork (wide) | Fills the background. Any brightness: it is tinted into its own dusk behind text. |
| Cover | Poster, square, circle, wide still, four pieces, or an icon. Every shape gets the same area. |
| Path | What it belongs to, one line, the middle shortens first. |
| Title | A logo if there is one, else the largest of the set sizes that fits two lines, then an ellipsis. |
| Facts | One line, most important first. What does not fit is left out, never wrapped. |
| Story | Three lines at most. |
| Line | none, progress, done, live, date or waiting. Splits into the thing's own parts. People can ride it. |
| Main action | One. |
| Actions | Three stay out on a wide screen, two on a phone, five and four in Panel. The rest go in More. |
| Views | Tabs for the page below, when it has them. |
| Neighbours | Seasons, issues, parts of a set. Only Carousel shows them. |

An empty slot closes up and leaves no gap. No artwork: the cover's colour lights the hero and it gets shorter. No cover: the title takes the space.
Everything moves on one spring (`../feel.ts`). `flight.ts` lets a cover picked elsewhere fly into the cover slot. `Docked.svelte` is what is left once you scroll past.

Views: `Horizon`, `Carousel`, `Panel`. Not clean yet: Horizon still imports ProgressiveBlur from `src/lib`.
