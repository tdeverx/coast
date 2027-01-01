// What two people think of the same things. The titles are real, the people, their stars and their words are made up, and every number on the pages is counted from this list. The list itself stays out of the repository. No looks in here.
import kept from 'virtual:alike';
import type { Face, Featured, IconName } from '../../coastal';
import { friends } from '../friends/who';
import { people } from '../hub/people';

export type Thing = { id: string; name: string; kind: 'show' | 'movie' | 'book' | 'game'; tall: string; wide?: string; /** Without words on it. */ back?: string; logo?: string; by?: string; year?: number; story?: string; tint?: string };
type Who = 'you' | 'Mira' | 'Joss' | 'Theo' | 'Ana' | 'Wren';
export type Title = Thing & { genre: string; themes: string[]; stars: Partial<Record<Who, number>>; /** The day of the year someone finished it. */ days: Partial<Record<Who, number>> };
export const icons: Record<Thing['kind'], IconName> = { show: 'tv', movie: 'film', book: 'book', game: 'gamepad' };

/** id, genre, themes, then the stars of you, Mira, Joss and Theo. A dash is someone who has not seen it. */
const table = (kept.table as string).trim().split('\n').map((line) => line.split(' '));
const whos: Who[] = ['you', 'Mira', 'Joss', 'Theo'];
/** Two more, so that there is someone to choose between: what each leans to, and their stars follow from it. */
const leans = { Ana: { Horror: 1.2, Drama: 0.8, end: 0.6, vampires: 0.8, crime: 0.6, Animation: -0.8, love: -1.4 }, Wren: { Animation: 1, Comedy: 0.8, space: 1, animals: 0.6, feelings: 0.8, Horror: -1.6, rich: -1.2, end: -1 } } as Record<'Ana' | 'Wren', Record<string, number>>;
/** The same made-up number for the same words every time, from 0 to 1. */
const luck = (words: string) => { let n = 2166136261; for (const letter of words) n = Math.imul(n ^ letter.charCodeAt(0), 16777619); return ((n ^ (n >>> 13)) >>> 0) % 997 / 997; };
export const titles: Title[] = table.map(([id, genre, themes, ...stars], i) => ({
  ...kept.titles[id!]!, genre: genre!, themes: themes!.split(','),
  stars: Object.fromEntries([
    ...whos.flatMap((who, i) => (stars[i] === '-' ? [] : [[who, Number(stars[i])]])),
    ...(stars.every((one) => one === '-') ? [] : Object.entries(leans).flatMap(([who, lean]) => (luck(id! + who) > 0.55 ? [] : [[who, Math.min(5, Math.max(1, Math.round(2 * (3.4 + [genre!, ...themes!.split(',')].reduce((sum, one) => sum + (lean[one] ?? 0), 0) + luck(who + id))) / 2))]]))),
  ]),
  // Mira is the quick one, Joss takes their time. Only so that the pages have something to find.
  days: (() => { const you = 4 + Math.round(((i * 0.618) % 1) * 357), by = (who: string, early: number) => { const gap = Math.round((luck(id! + who) - early) * 130), day = you + gap; return day < 3 || day > 362 ? you - gap : day; }; return { you, Mira: by('Mira', 0.72), Joss: by('Joss', 0.3), Theo: by('Theo', 0.5), Ana: by('Ana', 0.45), Wren: by('Wren', 0.6) }; })(),
}));
export const titleOf = (id: string) => titles.find((one) => one.id === id)!;
export const wideOf = ({ wide, tall }: Thing) => wide ?? tall;
export const backOf = (one: Thing) => one.back ?? wideOf(one);

/** What is said about a theme, as its name on a page. */
export const themes: Record<string, string> = { witches: 'Witches', vampires: 'Vampires', ghosts: 'Ghosts', space: 'Space', end: 'The end of the world', swords: 'Swords', heroes: 'Superheroes', dragons: 'Dragons', rich: 'Rich people problems', crime: 'Crime', chases: 'Car chases', love: 'Falling in love', animals: 'Talking animals', magic: 'Magic', myths: 'Old myths', feelings: 'Big feelings', robots: 'Robots', sisters: 'Sisters' };

/** What each said about a title. */
const said: Record<string, Partial<Record<Who, string>>> = kept.said;

const mine: Face = { name: 'You', art: people[0]!.face };
export type Both = Title & { you: number; them: number; apart: number };
/** You and one friend. */
export class Pair {
  who; face: Face; you = mine;
  /** Everything you both gave stars, what only you did, and what only they did. The loved ones first. */
  both: Both[]; onlyYou: Title[]; onlyThem: Title[]; neither: Title[];
  constructor(who: Exclude<Who, 'you'>) {
    this.who = who; this.face = { name: who, art: friends.find(({ name }) => name === who)?.art };
    const has = ({ stars }: Title, one: Who) => stars[one] !== undefined, love = (one: Who) => (a: Title, b: Title) => b.stars[one]! - a.stars[one]!;
    this.both = titles.filter((title) => has(title, 'you') && has(title, who)).map((title) => ({ ...title, you: title.stars.you!, them: title.stars[who]!, apart: Math.abs(title.stars.you! - title.stars[who]!) })).sort((a, b) => b.you + b.them - a.you - a.them);
    this.onlyYou = titles.filter((title) => has(title, 'you') && !has(title, who)).sort(love('you'));
    this.onlyThem = titles.filter((title) => !has(title, 'you') && has(title, who)).sort(love(who));
    this.neither = titles.filter((title) => !has(title, 'you') && !has(title, who));
  }
  /** As Coast counts it today: how far apart your stars are on average, out of the farthest two can be. Under five titles it says nothing. */
  get alike() { return this.both.length < 5 ? undefined : Math.round(100 * (1 - this.both.reduce((sum, { apart }) => sum + apart, 0) / this.both.length / 4.5)); }
  words = (title: Title, whose: 'you' | 'them') => said[title.id]?.[whose === 'you' ? 'you' : this.who];
  /** How much each of you would like something you have not seen, from what you gave things like it. Made up the easy way: Coast has its own match for that. */
  match = (title: Title, whose: 'you' | 'them') => {
    const one = whose === 'you' ? 'you' : this.who, given = title.stars[one];
    if (given !== undefined) return Math.round(given * 20);
    const like = titles.filter(({ stars, themes, genre }) => stars[one] !== undefined && (genre === title.genre || themes.some((theme) => title.themes.includes(theme))));
    const mean = like.length ? like.reduce((sum, { stars, themes }) => sum + stars[one]! * (themes.some((theme) => title.themes.includes(theme)) ? 2 : 1), 0) / like.reduce((sum, { themes }) => sum + (themes.some((theme) => title.themes.includes(theme)) ? 2 : 1), 0) : 3.5;
    return Math.round(Math.min(98, Math.max(20, mean * 19 + (luck(title.id + one) - 0.5) * 22)));
  };
  /** Every theme you both have at least two titles of, with what each of you gave them on average. */
  get themes() {
    return Object.entries(themes).flatMap(([id, name]) => {
      const own = titles.filter((title) => title.themes.includes(id)), mean = (one: Who) => { const all = own.flatMap(({ stars }) => stars[one] ?? []); return all.length < 2 ? undefined : all.reduce((sum, n) => sum + n, 0) / all.length; };
      const you = mean('you'), them = mean(this.who);
      return you === undefined || them === undefined ? [] : [{ id, name, you, them, lean: them - you, titles: own.filter(({ stars }) => stars.you !== undefined || stars[this.who] !== undefined) }];
    });
  }
}
export const pairs = { Mira: new Pair('Mira'), Joss: new Pair('Joss'), Ana: new Pair('Ana'), Wren: new Pair('Wren'), Theo: new Pair('Theo') };
export type Friend = keyof typeof pairs;
export const said5 = (n: number) => `${n} ${n === 1 ? 'star' : 'stars'}`;
export const one = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace('.0', '');
export const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
/** A title for the top of a page. */
export const heroOf = (title: Thing, more: Partial<Featured> = {}): Featured => ({ id: title.id, name: title.name, logo: title.logo, ...(title.kind === 'book' ? { cover: { art: title.tall, as: 'book' as const } } : { art: backOf(title) }), tint: title.tint, ...more });
export const shots: Record<string, string> = kept.shots ?? {};
