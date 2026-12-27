// The ideas by number, which page each is for, and what the page around them can do.
import type { Snippet } from 'svelte';
import type { Title } from '../search/brain/library';
import type { Pick } from '../title/play';

export type Does = { saved: (id: string) => boolean; keep: (id: string) => void; open: (id: string) => void; play: (title: Title, start?: boolean, pick?: Pick) => void; go: (number: number) => void; meet: (name: string) => void; /** Plans a party around it, where the page can. */ plan?: () => void };
/** How far someone is in a movie, for the pages that go by it. */
export type Where = 'new' | 'half' | 'seen';
export type Idea = { number: number; page: 'Movie' | 'Show' | 'Collection'; as: string; name: string; /** Can be looked at before, halfway and after. */ where?: boolean };
export const ideas: Idea[] = [
  { number: 1, page: 'Movie', as: 'stopped', name: 'Where you stopped' }, { number: 2, page: 'Movie', as: 'scenes', name: 'Scenes' }, { number: 3, page: 'Movie', as: 'states', name: 'Before and after', where: true },
  { number: 4, page: 'Movie', as: 'night', name: 'Make a night of it' }, { number: 5, page: 'Movie', as: 'place', name: 'Its place in the set' },
  { number: 6, page: 'Show', as: 'line', name: 'The whole show in one line' }, { number: 7, page: 'Show', as: 'row', name: 'All seasons in one row' }, { number: 8, page: 'Show', as: 'picture', name: 'Season in the picture' },
  { number: 9, page: 'Show', as: 'airing', name: 'The next one is Sunday' }, { number: 10, page: 'Show', as: 'best', name: 'Best episodes' },
  { number: 11, page: 'Collection', as: 'panels', name: 'Side by side' }, { number: 12, page: 'Collection', as: 'scroll', name: 'One after another' }, { number: 13, page: 'Collection', as: 'fan', name: 'The fan' },
  { number: 14, page: 'Collection', as: 'order', name: 'In order' }, { number: 15, page: 'Collection', as: 'marathon', name: 'All in one go' },
  { number: 16, page: 'Movie', as: 'all', name: '1, 2, 3 and 5 together', where: true }, { number: 17, page: 'Show', as: 'all', name: '6, 7 and 9 together' }, { number: 18, page: 'Collection', as: 'all', name: '11, 14 and 15 together' },
];
/** What a page puts at the foot of the screen, over everything. */
export class Foot { line = $state.raw<Snippet>(); }
