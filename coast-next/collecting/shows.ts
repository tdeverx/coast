// The made-up shows of this demo, their episodes and what is drawn from them. A deck is every episode and one legendary card.
import { art, maybe } from './art';

export type Rarity = 'common' | 'rare' | 'legendary';
export type CardId = string;
export type CardOf = { id: CardId; show: string; name: string; line: string; rarity: Rarity; episode?: number; tall: string; wide: string; other?: string; deep: string };
export type Show = { id: string; name: string; short: string; year: string; genre: string; tint: string; logo: string; title: string; back: string; cards: CardOf[]; episodes: number };

/** The first and the last one of a season are rare, and there is one legendary card that is no episode. Nobody picks these by hand. */
function show(id: string, name: string, short: string, year: string, genre: string, tint: string, episodes: [file: string, name: string][], legend: [file: string, name: string, line: string]): Show {
  const cards = [...episodes, legend].map(([file, title], i): CardOf => {
    const last = i === episodes.length, rarity = last ? 'legendary' : i === 0 || i === episodes.length - 1 ? 'rare' : 'common';
    return { id: file, show: id, name: title, line: last ? legend[2] : `Season 1, episode ${i + 1}`, rarity, episode: last ? undefined : i, tall: art(file), wide: art(`${file}-wide`), other: maybe(`${file}-other`), deep: art(`${file}-deep`) };
  });
  return { id, name, short, year, genre, tint, logo: art(`name-${id}`), title: art(`logo-${id}`), back: art(`back-${id}`), cards, episodes: episodes.length };
}
export const shows: Show[] = [
  show('saltglass', 'Saltglass', 'Saltglass', '2026', 'Mystery', '#f0787a', [['lamp', 'The Lamp'], ['low-water', 'Low Water'], ['fog-signal', 'Fog Signal'], ['drowned-bell', 'The Drowned Bell'], ['keepers-stairs', 'The Keeper’s Stairs'], ['black-rock', 'Black Rock'], ['wreckers', 'Wreckers'], ['lights-out', 'Lights Out']], ['great-lens', 'The Great Lens', 'The one of the whole show']),
  show('kestrel', 'Kestrel Station', 'Kestrel', '2025', 'Science fiction', '#79c4f2', [['arrival', 'Arrival'], ['dark-side', 'Dark Side'], ['greenhouse', 'The Greenhouse'], ['ring-road', 'Ring Road'], ['red-shift', 'Red Shift']], ['kestrel', 'The Kestrel', 'The one of the whole show']),
  show('amber', 'The Amber Route', 'Amber Route', '2024', 'Adventure', '#f2a04e', [['first-dune', 'First Dune'], ['the-well', 'The Well'], ['glass-storm', 'Glass Storm'], ['canyon', 'The Narrows'], ['two-suns', 'Two Suns']], ['amber', 'The Amber', 'The one of the whole show']),
];
/** The foil of a pack that is about no show. */
export const mixed = '#b3c6ff';
export const showOf = (id: string) => shows.find((one) => one.id === id)!;
export const cards = shows.flatMap((one) => one.cards);
export const cardOf = (id: CardId) => cards.find((one) => one.id === id)!;

/** Better versions of one card. Two the same make one of the next. The names are drafts, the finishes are the collector card's own. */
export const tiers = [
  { name: 'Paper', finish: 'matte' },
  { name: 'Gloss', finish: 'glossy' },
  { name: 'Foil', finish: 'foil' },
  { name: 'Holo', finish: 'holographic' },
] as const;
export const rarities: Record<Rarity, { name: string; often: number; worth: number }> = {
  common: { name: 'Common', often: 10, worth: 1 },
  rare: { name: 'Rare', often: 4, worth: 3 },
  legendary: { name: 'Legendary', often: 1.2, worth: 8 },
};

export type StickerId = string;
export const stickers: { id: StickerId; name: string; show?: string; art: string }[] = [
  ['lighthouse', 'Lighthouse', 'saltglass'], ['buoy', 'Buoy', 'saltglass'], ['bottle', 'Ship in a bottle', 'saltglass'], ['saltglass', 'Saltglass', 'saltglass'],
  ['ringed', 'Ringed planet', 'kestrel'], ['helmet', 'Helmet', 'kestrel'], ['rocket', 'Rocket', 'kestrel'], ['kestrel', 'Kestrel Station', 'kestrel'],
  ['camel', 'Camel', 'amber'], ['suns', 'Happy sun', 'amber'], ['beetle', 'Beetle', 'amber'], ['amber', 'The Amber Route', 'amber'],
  ['popcorn', 'Popcorn'], ['onemore', 'One more episode'], ['moon', 'Up too late'], ['coast', 'Coast'],
].map(([id, name, of]) => ({ id: id!, name: name!, show: of, art: art(`sticker-${id}`) }));
export const stickerOf = (id: StickerId) => stickers.find((one) => one.id === id)!;
