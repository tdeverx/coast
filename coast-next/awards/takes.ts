import type { Component } from 'svelte';
import type { Drawn } from './award';
import Folded from './takes/Folded.svelte';
import Glass from './takes/Glass.svelte';
import Ink from './takes/Ink.svelte';
import Leader from './takes/Leader.svelte';
import Number from './takes/Number.svelte';
import Paper from './takes/Paper.svelte';
import Rings from './takes/Rings.svelte';
import Sign from './takes/Sign.svelte';
import Sticker from './takes/Sticker.svelte';
import Tilt from './takes/Tilt.svelte';

export type Take = { n: number; id: string; name: string; says: string; draws: Component<Drawn>; lasts: number };
export const takes: Take[] = [
  { n: 1, id: 'paper', name: 'Cut paper', says: 'The cinema ticket and its family, all from the same paper.', draws: Paper, lasts: 2400 },
  { n: 2, id: 'stickers', name: 'Foil stickers', says: 'Cut round the title’s own logo. The corner peels.', draws: Sticker, lasts: 1800 },
  { n: 3, id: 'glass', name: 'Stained glass', says: 'One pane for every episode or night.', draws: Glass, lasts: 3200 },
  { n: 4, id: 'rings', name: 'Colour rings', says: 'The colours of what you watched, a ring each.', draws: Rings, lasts: 2800 },
  { n: 5, id: 'tilt', name: 'Tilt print', says: 'Move across it and the picture changes.', draws: Tilt, lasts: 2600 },
  { n: 6, id: 'ink', name: 'Two inks', says: 'A little screen print, printed as you earn it.', draws: Ink, lasts: 2600 },
  { n: 7, id: 'number', name: 'Big number', says: 'Just the number, filled with what you watched.', draws: Number, lasts: 2400 },
  { n: 8, id: 'sign', name: 'Cinema sign', says: 'Loose letters on a lit box. Owners type their own.', draws: Sign, lasts: 2800 },
  { n: 9, id: 'folded', name: 'Fold-out', says: 'A strip that opens, a panel for each one.', draws: Folded, lasts: 2000 },
  { n: 10, id: 'leader', name: 'Film countdown', says: 'Three, two, one, and there is your picture.', draws: Leader, lasts: 3600 },
];
