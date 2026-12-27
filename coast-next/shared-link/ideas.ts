// The ideas by number, and what each can be looked at for.
import type { Sort } from './given';

export type Idea = {
  number: number; name: string;
  /** What it was drawn for. Without it, for everything that can be shared. */
  for?: Sort[];
  /** The cases it has. */
  cases?: { value: string; label: string }[];
};
/** What the one design is looked at in: the moments of a movie, everything else that can be sent, and the times it doesn’t open. */
const moments = [{ value: 'sent', label: 'It arrives' }, { value: 'tonight', label: 'Tonight' }, { value: 'after', label: 'After the end' }, { value: 'coast', label: 'You have Coast' }, { value: 'episode', label: 'An episode' }, { value: 'comic', label: 'A comic' }, { value: 'song', label: 'A song' }, { value: 'closed', label: 'Closed' }, { value: 'full', label: 'Full' }, { value: 'wrong', label: 'Not a link' }, { value: 'failed', label: 'No answer' }];
export const ideas: Idea[] = [
  { number: 1, name: 'The whole picture' },
  { number: 2, name: 'In the sidebar' },
  { number: 3, name: 'One card' },
  { number: 4, name: 'Already in the player', for: ['movie', 'episode', 'song'] },
  { number: 5, name: 'A page to look round', for: ['movie', 'episode'] },
  { number: 6, name: 'One sentence' },
  { number: 7, name: 'With a few words' },
  { number: 8, name: 'A ticket for tonight', for: ['movie', 'episode'] },
  { number: 9, name: 'Time running out', for: ['movie'], cases: [{ value: 'hours', label: 'Hours left' }, { value: 'hour', label: 'Under an hour' }, { value: 'minutes', label: 'Last minutes' }] },
  { number: 10, name: 'After the end', for: ['movie'] },
  { number: 11, name: 'It doesn’t open', cases: [{ value: 'closed', label: 'Closed' }, { value: 'wrong', label: 'Not a link' }, { value: 'full', label: 'Full' }, { value: 'failed', label: 'No answer' }] },
  { number: 12, name: 'You have Coast', for: ['movie'] },
  { number: 13, name: 'All in one', cases: moments },
];
