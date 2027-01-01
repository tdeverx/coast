import type { Component } from 'svelte';
import Between from './Between.svelte';
import Cascade from './Cascade.svelte';
import Contents from './Contents.svelte';
import Cross from './Cross.svelte';
import Opens from './Opens.svelte';
import Pile from './Pile.svelte';
import Rollers from './Rollers.svelte';
import Spines from './Spines.svelte';
import Swipe from './Swipe.svelte';
import Threads from './Threads.svelte';
import Wall from './Wall.svelte';
import type { Inside } from './data.svelte';

export type Take = { no: number; name: string; /** How it works, in a line. */ how: string; /** What it is for, and what it is not for. */ suits: string; /** What is not in the kit or on the server yet. */ needs: string; starts: string; page: Component<{ inside: Inside }> };
export const takes: Take[] = [
  { no: 1, name: 'Swipe cards', how: 'Press an episode and it comes up as a card. Swipe to the next, pull down to put it back.', suits: 'Everything with parts: episodes, songs, issues, movies in a collection.', needs: 'A card with a story on it, and the strokes at the foot.', starts: 'many', page: Swipe },
  { no: 2, name: 'Two directions', how: 'Each episode has the whole screen. Sideways is the next one, up and down the next season.', suits: 'Shows with good pictures. Less for records, where every song has the same cover.', needs: 'The map of dots.', starts: 'many', page: Cross },
  { no: 3, name: 'Pile', how: 'One at a time. Throw it right when you have seen it, left for not now.', suits: 'Catching up on what you saw elsewhere, going through a record, a pile of issues.', needs: 'The pile itself.', starts: 'long', page: Pile },
  { no: 4, name: 'Rollers', how: 'Turn the season and the episode like a time on an alarm clock.', suits: 'Very long shows, when you know roughly where you want to be.', needs: 'The drum.', starts: 'long', page: Rollers },
  { no: 5, name: 'Wall', how: 'The whole show on one screen, a line for each season. What you point at or slide over grows.', suits: 'Seeing what you have, what you saw and what is missing. Needs more than ten parts to be worth it.', needs: 'The growing grid.', starts: 'many', page: Wall },
  { no: 6, name: 'Spines', how: 'Seasons stand on a shelf like boxes. Take one out and it opens at what is in it.', suits: 'Shows, comic stories, book series, collections.', needs: 'The shelf. It works like the slices on the collection idea from earlier.', starts: 'many', page: Spines },
  { no: 7, name: 'Contents', how: 'Only names, like the contents of a book. The one in the middle shows its picture.', suits: 'Records, chapters and shows known for their titles. Works without any pictures.', needs: 'Nothing new but the layout.', starts: 'short', page: Contents },
  { no: 8, name: 'Opens where it stands', how: 'Press a title in any row and its parts come out beside it, without going to a page.', suits: 'Every row in Coast, with all kinds of media mixed.', needs: 'A row that can open. The cards are the ones we have.', starts: 'short', page: Opens },
  { no: 9, name: 'Before and next', how: 'Only the one you are in, the one before and the one after. The rest is a number at either end.', suits: 'Shows you are in the middle of. It would take the place of the episodes row.', needs: 'A card with a story on it, as in 1.', starts: 'short', page: Between },
  { no: 10, name: 'Threads', how: 'Pick someone or a story, and only the episodes about that are left, from every season.', suits: 'Long shows. For the rest it has the first and last ones, the longest and what you have not seen.', needs: 'Who is in each episode. The server does not keep that for whole shows yet.', starts: 'long', page: Threads },
  { no: 11, name: 'Posters that fan out', how: 'Seasons are posters. Press one and its episodes come out from under it, already at your next one. Press that, and everything about it is on one card, with the one before and after at its sides.', suits: 'Shows with more than one season. What has no seasons opens from its own poster.', needs: 'A row that opens in place, and a page that stands on a card.', starts: 'many', page: Cascade },
];
