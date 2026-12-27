// The ideas by number, which page each is for, and what the page around them can do.
import type { Title } from '../search/brain/library';

export type Does = {
  saved: (id: string) => boolean; keep: (id: string) => void; open: (id: string) => void; play: (title: Title, start?: boolean) => void;
  /** To the page of someone, of a network or studio, or to the idea with this number. */
  person: (name?: string) => void; house: (id: string) => void; go: (number: number) => void;
};
export type Idea = { number: number; page: string; name: string; /** What it can be looked at for. */ of?: 'house' | 'who' };
export const ideas: Idea[] = [
  { number: 1, page: 'Person', name: 'Known for' }, { number: 2, page: 'Person', name: 'First in the sidebar' }, { number: 3, page: 'Person', name: 'Every role' },
  { number: 4, page: 'Network and studio', name: 'Wall on top', of: 'house' }, { number: 5, page: 'Network and studio', name: 'By time', of: 'house' }, { number: 6, page: 'Network and studio', name: 'Everything', of: 'house' },
  { number: 7, page: 'Discover', name: 'Front page' }, { number: 8, page: 'Discover', name: 'Ways in' }, { number: 9, page: 'Discover', name: 'One at a time' }, { number: 10, page: 'Discover', name: 'A sentence' },
  { number: 11, page: 'Profile', name: 'Cover', of: 'who' }, { number: 12, page: 'Profile', name: 'Shelf', of: 'who' }, { number: 13, page: 'Profile', name: 'The two of you', of: 'who' },
  { number: 14, page: 'From a title', name: 'Full cast' }, { number: 15, page: 'From a title', name: 'More like this' },
  // 4, 5 and 6 on one page (Taylor, 27 December: "combine 4, 5, 6").
  { number: 16, page: 'Network and studio', name: '4, 5 and 6 together', of: 'house' },
];
