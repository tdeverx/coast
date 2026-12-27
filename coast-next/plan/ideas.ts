// The ideas by number, and which way each takes through the same plan.
import type { From } from './plan.svelte';

export type As = 'ticket' | 'evening' | 'together' | 'steps' | 'offers' | 'night' | 'after' | 'theirs' | 'whole';
export type Idea = { number: number; as: As; name: string; /** Where it makes most sense to start it from. */ from: From };
export const ideas: Idea[] = [
  { number: 1, as: 'ticket', name: 'Fill in the ticket', from: 'movie' }, { number: 2, as: 'evening', name: 'Drag it along the evening', from: 'movie' }, { number: 3, as: 'together', name: 'Who first', from: 'nothing' },
  { number: 4, as: 'steps', name: 'One question at a time', from: 'nothing' }, { number: 5, as: 'offers', name: 'Let them choose', from: 'movie' }, { number: 6, as: 'night', name: 'A whole night', from: 'set' },
  { number: 7, as: 'after', name: 'Once you have asked', from: 'movie' }, { number: 8, as: 'theirs', name: 'What a friend gets', from: 'movie' },
  { number: 9, as: 'whole', name: 'All in one', from: 'nothing' },
];
