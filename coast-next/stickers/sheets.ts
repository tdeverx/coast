// What is on each sheet, and which stickers are printed on holo vinyl. The pictures are the ones of `collecting/`.
const files = import.meta.glob('../collecting/art/sticker-*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const holo = new Set(['ringed', 'beetle', 'rocket', 'suns', 'kestrel']);
const one = (id: string) => ({ id, art: files[`../collecting/art/sticker-${id}.webp`]!, holo: holo.has(id) });
export const sheets = [
  ['lighthouse', 'ringed', 'popcorn', 'beetle', 'onemore', 'camel', 'kestrel', 'buoy'].map(one),
  ['rocket', 'moon', 'helmet', 'suns', 'saltglass', 'coast', 'bottle', 'amber'].map(one),
];
/** Where a stuck one is, as a share of the wall from its middle, and how far it is turned. */
export type Stuck = { id: string; x: number; y: number; turn: number };
/** A few are there already, so the first one of yours has something to land on. */
export const before: Stuck[] = [
  { id: 'coast', x: -0.33, y: 0.2, turn: 0.14 }, { id: 'moon', x: -0.235, y: 0.29, turn: -0.2 }, { id: 'saltglass', x: -0.285, y: 0.06, turn: -0.12 }, { id: 'popcorn', x: -0.175, y: 0.13, turn: 0.18 },
];
