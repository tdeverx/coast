// Made-up titles from the demos. Real ones arrive when this page is wired to Coast.
const files = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const art = (id: string, crop: 'wide' | 'tall') => files[`./art/${id}-${crop}.webp`];
const names: Record<string, string> = {
  saltglass: 'Saltglass', 'night-ferry': 'Night Ferry', 'amber-route': 'The Amber Route', understory: 'Understory',
  'parallax-motel': 'Parallax Motel', 'kestrel-station': 'Kestrel Station', 'hollow-tide': 'Hollow Tide', emberline: 'Emberline',
  'paper-astronomers': 'Paper Astronomers', 'glasshouse-nine': 'Glasshouse Nine', 'low-sun': 'Low Sun', winterkeep: 'Winterkeep',
};
const all = Object.keys(names).map((id) => ({ id, name: names[id], wide: art(id, 'wide'), tall: art(id, 'tall') }));
export type Title = (typeof all)[number];
export const hero = all[0];
export const film = all[1];
export const from = (start: number) => [...all.slice(start), ...all.slice(0, start)];
