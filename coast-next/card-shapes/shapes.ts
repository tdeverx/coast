// The shapes to choose from for the cards of the Library row. Only how high they are and their shape differs, the card is the one of the kit.
import type { Attachment } from 'svelte/attachments';
export const shapes = [
  { id: '0', label: 'Today', high: 1, ratio: '16 / 9', says: 'Today, 16 by 9' }, { id: '1', label: '1', high: 0.9, ratio: '2 / 1', says: '1, 2 by 1' },
  { id: '2', label: '2', high: 0.8, ratio: '7 / 3', says: '2, 21 by 9' }, { id: '3', label: '3', high: 0.66, ratio: '3 / 1', says: '3, 3 by 1' },
];
/** Every wide card in it has this shape. */
export const shaped = ({ high, ratio }: (typeof shapes)[number]): Attachment<HTMLElement> => (node) => { node.style.setProperty('--outer-card', `calc(${high} * var(--size-card))`); node.style.setProperty('--shape-wide', ratio); };
