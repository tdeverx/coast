// Fills the hero's slots from the made-up library.
import { heroes } from '../hero/cases';
import type { Hero } from '../../system/hero/hero';
import { doing, people, titles, tall, wide, household } from '../shared/data';
import type { Coast, CoverKind, Page } from './coast.svelte';

const bigs = import.meta.glob('../hero/art/*-wide.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const large = (id: string) => bigs[`../hero/art/${id}-wide.webp`] ?? wide(id);
const covers = import.meta.glob('../hero/art/*-cover.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const cover = (id: string) => covers[`../hero/art/${id}-cover.webp`] ?? tall(id);
const by = Object.fromEntries(heroes.map(h => [h.id, h])) as Record<string, Hero>;
const from: Record<string, string> = { 'night-ferry': 'film', saltglass: 'show', 'amber-route': 'long', emberline: 'game', 'paper-astronomers': 'book', 'glasshouse-nine': 'comic', 'hollow-tide': 'album', 'low-sun': 'soon', winterkeep: 'missing', understory: 'poster', 'parallax-motel': 'busy' };

export function titleHero(id: string, part?: 'season' | 'episode', coast?: Coast, name?: string): Hero {
  if (part === 'episode') return id === 'saltglass' && (!name || name === by.episode.title) ? by.episode : { ...by.episode, id: `${id}-${name}`, title: name ?? 'Episode 1', path: [titles[id].name, id === 'kestrel-station' ? 'Season 3' : 'Season 2'], art: large(id), tint: titles[id].glow, facts: ['12', '48m'], cover: { shape: 'wide', src: wide(id) }, story: 'Nobody on the late shift remembers opening the door, and the log says all of them did.', primary: { text: 'Play', icon: 'play' }, line: { state: 'none', text: '48 min' } };
  if (part === 'season') return id === 'kestrel-station' ? by.season : { ...by.season, id: `${id}-season`, title: 'Season 2', path: [titles[id].name], art: large(id), tint: titles[id].glow, story: by.show.story, facts: ['Drama', '2024', '12', '10 episodes'], cover: { shape: 'poster', src: cover(`${id}-2`) }, primary: { text: 'Play E5', icon: 'play' }, line: { state: 'progress', at: .4, text: '6 episodes left' } };
  if (id === 'kestrel-station') return { ...by.season, id, title: 'Kestrel Station', path: undefined, facts: ['Sci-fi', '2023', '12', '3 seasons'], primary: { text: 'Play S3 E6', icon: 'play' }, line: { state: 'progress', at: .7, text: '5 episodes left' } };
  const base = by[from[id]] ?? by.film;
  const hero: Hero = { ...base, id, art: large(id), logo: undefined };
  if (id === 'winterkeep') Object.assign(hero, { muted: false, primary: { text: 'Play E1', icon: 'play' }, line: { state: 'none', text: 'Ready to watch' } });
  if (id === 'hollow-tide' && coast) { const m = coast.music; const on = m?.id === id; hero.primary = { text: on && m!.playing ? 'Pause' : on ? 'Resume' : 'Play', icon: on && m!.playing ? 'pause' : 'play' }; hero.line = { state: 'none', text: on ? 'Undertow, track 4' : undefined }; hero.story = 'Eleven pieces for harmonium and harbour, recorded in one night with the windows open.'; }
  return hero;
}
export const kindOf = (id: string, part?: 'season' | 'episode'): CoverKind => part ?? titles[id].kind;
export function personHero(id: string, coast: Coast): Hero {
  const mine = id === coast.profile, home = household.find(p => p.id === id), p = people[id] ?? home!;
  if (mine) return { ...by.profile, id, title: p.name, path: [`@${id}`], art: large(home!.art), cover: { shape: 'circle', src: p.face }, tint: titles[home!.art].glow, story: id === 'morgan' ? by.profile.story : undefined, line: { state: 'none' }, primary: { text: 'Edit profile' }, views: undefined };
  const t = titles[p.title ?? 'understory'], off = p.status === 'offline';
  return { ...by.friend, id, title: p.name, path: [`@${id}`], art: large(t.id), focus: undefined, cover: { shape: 'circle', src: p.face }, tint: t.glow, facts: [`${p.taste}% match`, '204 films', '33 shows'], views: undefined,
    primary: off ? { text: 'Say hello', icon: 'smile' } : p.party ? { text: coast.joined ? 'Leave party' : 'Join party', icon: 'party' } : { text: t.kind === 'game' ? 'Play together' : 'Start together', icon: 'play' }, line: { state: 'none', text: off ? `Here ${p.seen}` : `${doing[t.kind]} ${t.name}` } };
}
export const heroFor = (page: Page, coast: Coast): Hero | undefined => page.kind === 'title' ? titleHero(page.id, page.part, coast, page.name) : page.kind === 'person' ? personHero(page.id, coast) : undefined;
