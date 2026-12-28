// The ten takes, by number. The numbers stay, whatever is picked.
import type { Component } from 'svelte';
import Climb from './takes/Climb.svelte';
import Corridor from './takes/Corridor.svelte';
import Fan from './takes/Fan.svelte';
import Fluted from './takes/Fluted.svelte';
import Fused from './takes/Fused.svelte';
import Golden from './takes/Golden.svelte';
import Moon from './takes/Moon.svelte';
import Pile from './takes/Pile.svelte';
import Replay from './takes/Replay.svelte';
import Sheet from './takes/Sheet.svelte';
import type { Size, Take } from './streak';

export type One = { n: number; id: string; name: string; says: string; draws: Component<Take>; size: Size };
export const takes: One[] = [
  { n: 1, id: 'pile', name: 'Pile', says: 'Every night lies on the one before.', draws: Pile, size: 'tall' },
  { n: 2, id: 'fan', name: 'Fan', says: 'Opens a little further each night. All the way open is your longest.', draws: Fan, size: 'big' },
  { n: 3, id: 'climb', name: 'Climb', says: 'Each night stands higher than the last.', draws: Climb, size: 'wide' },
  { n: 4, id: 'drops', name: 'Drops', says: 'Nights in a row flow into one.', draws: Fused, size: 'big' },
  { n: 5, id: 'moon', name: 'Moon', says: 'Tonight as a moon. It is full at your longest.', draws: Moon, size: 'small' },
  { n: 6, id: 'spiral', name: 'Spiral', says: 'Tonight is largest, and it winds in to where it began.', draws: Golden, size: 'wide' },
  { n: 7, id: 'corridor', name: 'Corridor', says: 'Tonight in front, the nights before it off into the dark.', draws: Corridor, size: 'wide' },
  { n: 8, id: 'ribs', name: 'Ribbed glass', says: 'One more rib is clear each night. At your longest you see all of it.', draws: Fluted, size: 'small' },
  { n: 9, id: 'replay', name: 'Replay', says: 'Move across it to go through every night.', draws: Replay, size: 'big' },
  { n: 10, id: 'sheet', name: 'Sheet', says: 'A place for every night of your longest, tonight under glass.', draws: Sheet, size: 'wide' },
];
/** How they stand together. */
export const together = [1, 2, 4, 9, 5, 8, 3, 6, 7, 10].map((n) => takes[n - 1]!);
