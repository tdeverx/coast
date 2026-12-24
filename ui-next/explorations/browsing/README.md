# Browsing

Demo 6: four liked interactions in the places they suit, on the shared demo frame. Everything shown is made up; `src/` is untouched.

Run: `EXPLORATION=browsing bun run --bun vite --config ui-next/explorations/vite.config.mjs`
Link to an idea and a take: `#pick-full`, `#lists-beside`, `#home-full`. `[` and `]` step through the ideas.

| Idea | Page | General part in `system/` |
| --- | --- | --- |
| Pick for me: swipe, one at a time | For You has the way in | `Feed` |
| Carousel | Albums, Collections | `hero/Carousel` (`beside`, `at`, `onprimary` and `onaction` are new) |
| Wheel | Episodes of a season, music queue | `Wheel` |
| Wallet | Lists | `Deck` |

Two takes, the same question for each: `full` gives the idea the whole page, `beside` keeps the words on the left where other pages have them and puts the thing you move on the right.

`BrowsePage` picks these pages and falls back to the shared frame's `AppPage`. `browse.svelte.ts` keeps your place when a take is flipped.
