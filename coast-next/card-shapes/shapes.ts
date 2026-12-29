// The shapes to choose from. Only `--shape-poster` differs, everything else is the grid as it is.
import type { Attachment } from 'svelte/attachments';
export const shapes = [
  { id: '0', label: 'Today', ratio: '2 / 3', says: 'Today, 2 by 3' }, { id: '1', label: '1', ratio: '5 / 7', says: '1, 5 by 7' },
  { id: '2', label: '2', ratio: '3 / 4', says: '2, 3 by 4' }, { id: '3', label: '3', ratio: '4 / 5', says: '3, 4 by 5' },
];
/** Everything in it has posters of this shape. */
export const shaped = (ratio: string): Attachment<HTMLElement> => (node) => node.style.setProperty('--shape-poster', ratio);
