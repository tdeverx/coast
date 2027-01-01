// What a club is, whatever it looks like: who is in it, what they are on and how far everyone is, what was said and where, what they vote on, when they meet and what
// they finished. Every take draws this same thing, so what you do in one is still so in the next. The people and all they say are made up. No looks in here.
import kept from 'virtual:clubs';
import type { ChatLine, Face, Featured, IconName } from '../../coastal';
import { friends } from '../friends/who';
import { people as home } from '../hub/people';

export type Thing = { id: string; name: string; kind: 'show' | 'movie' | 'book' | 'game'; tall: string; wide?: string; /** Without words on it, for where its name stands on top. */ back?: string; logo?: string; by?: string; year?: number; story?: string; tint?: string };
export const thing = (id: string): Thing => kept.titles[id]!;
export const wideOf = ({ wide, tall }: Thing) => wide ?? tall;
/** A book has only its cover, so its card stands. */
export const shapeOf = ({ kind, wide }: Thing) => (kind === 'book' || !wide ? 'poster' as const : 'wide' as const);
export const artOf = (one: Thing) => (shapeOf(one) === 'wide' ? wideOf(one) : one.tall);
export const icons: Record<Thing['kind'], IconName> = { show: 'tv', movie: 'film', book: 'book', game: 'gamepad' };

export const YOU = 'You';
const mine = home[0]!, tones = { open: { label: 'Open', tone: 'info' }, online: { label: 'Online', tone: 'success' }, away: { label: 'Away', tone: 'warning' }, busy: { label: 'Busy', tone: 'danger' }, offline: undefined } as const;
export const face = (name: string, how = false): Face => { if (name === YOU) return { name: YOU, art: mine.face }; const friend = friends.find((one) => one.name === name); return { name, art: friend?.art, status: how && friend ? tones[friend.how] : undefined }; };
export const faces = (names: string[]) => names.map((name) => face(name));
export const and = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? '');

/** Days from now, so that it is always a few days until the next evening. */
const DAY = 86_400_000, today = new Date();
const on = (days: number) => new Date(today.getTime() + days * DAY);
const sunday = (7 - today.getDay()) % 7 || 7;
export const dated = (days: number) => on(days).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export const short = (days: number) => on(days).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const weekday = (days: number) => on(days).toLocaleDateString('en-GB', { weekday: 'long' });
/** A month counted from this one: -1 is the last. */
export const month = (by: number, how: 'long' | 'short' = 'long') => new Date(today.getFullYear(), today.getMonth() + by, 1).toLocaleDateString('en-GB', { month: how });

export type Said = { id: string; who: string; at: number; text: string; signs?: [sign: string, ...who: string[]][] };
export type Offer = { title: Thing; by: string; why: string; votes: string[] };
export type Night = { id: string; days: number; time: string; line: string; title: Thing; coming: string[] };
export type Done = { title: Thing; by: string; ago: number; stars: Record<string, number>; word?: [who: string, text: string] };
type Made = {
  id: string; name: string; line: string; rhythm: string; now?: Thing; story: string;
  /** What it is counted in, and how many there are. A movie is one. */
  unit: 'Episode' | 'Page' | 'Mission' | 'Movie'; parts: { name?: string; art?: string; to: number }[];
  at: Record<string, number>; goal: number; picked: string; said: Omit<Said, 'id'>[]; offers: Offer[]; nights: Night[]; done: Done[];
};

export class Club {
  id; name = $state(''); line; rhythm; unit; parts; goal; picked; done; story;
  now = $state.raw<Thing>();
  at = $state<Record<string, number>>({});
  said = $state.raw<Said[]>([]);
  offers = $state<Offer[]>([]);
  nights = $state<Night[]>([]);
  /** What you chose for the month that is yours. */
  yours = $state.raw<Thing>();
  constructor(made: Made) {
    this.id = made.id; this.name = made.name; this.line = made.line; this.rhythm = made.rhythm; this.unit = made.unit; this.parts = made.parts; this.goal = made.goal; this.picked = made.picked; this.done = made.done; this.story = made.story;
    this.now = made.now; this.at = made.at; this.said = made.said.map((one, i) => ({ ...one, id: `${made.id}-${i}` })); this.offers = made.offers; this.nights = made.nights;
  }
  get who() { return Object.keys(this.at); }
  get others() { return this.who.filter((name) => name !== YOU); }
  /** How many parts you have had. */
  get mine() { return this.at[YOU] ?? 0; }
  get all() { return this.parts.length; }
  get through() { return this.mine >= this.all; }
  get single() { return this.unit === 'Movie'; }
  /** Where a part is, in words. */
  place = (at: number) => (this.single ? (at ? 'Seen it' : 'Before the movie') : at ? `${this.unit} ${this.parts[at - 1]!.to}` : 'Not begun');
  /** How far someone is, out of all. */
  far = (name: string) => { const at = this.at[name] ?? 0; return this.single ? (at ? 'Has seen it' : 'Not yet') : at ? `${this.place(at)} of ${this.parts.at(-1)!.to}` : 'Not begun'; };
  there = (at: number) => this.who.filter((name) => this.at[name] === at);
  /** What you may read, and what waits further on. */
  get heard() { return this.said.filter(({ at }) => at <= this.mine); }
  get waiting() { return this.said.filter(({ at }) => at > this.mine); }
  /** The next place where someone said something you can't read yet. */
  get opens() { return Math.min(...this.waiting.map(({ at }) => at)); }
  get waits() { const many = this.waiting.length; return many ? `${many} more ${this.single ? 'once you have seen it' : `from ${this.place(this.opens).toLowerCase()} on`}` : undefined; }
  get due() { return this.single ? `Together on ${weekday(sunday)}` : `${this.place(this.goal)} by ${weekday(sunday)}`; }
  get onTime() { return this.mine >= this.goal; }
  get next() { return this.nights[0]; }
  /** The ones with the most votes first. */
  get ranked() { return this.offers.toSorted((a, b) => b.votes.length - a.votes.length); }
  get voted() { return this.offers.some(({ votes }) => votes.includes(YOU)); }
  on = () => { if (this.mine < this.all) this.at[YOU] = this.mine + 1; };
  back = () => { if (this.mine) this.at[YOU] = this.mine - 1; };
  say = (text: string) => { this.said = [...this.said, { id: `${this.id}-${this.said.length}`, who: YOU, at: this.mine, text }]; };
  feel = (id: string, sign: string) => { this.said = this.said.map((one) => { if (one.id !== id) return one; const signs = one.signs ?? [], same = signs.find(([is]) => is === sign); return { ...one, signs: same ? signs.map((all) => (all === same ? (all.includes(YOU) ? all.filter((who) => who !== YOU) as typeof all : [...all, YOU] as typeof all) : all)).filter(({ length }) => length > 1) : [...signs, [sign, YOU]] }; }); };
  vote = (offer: Offer) => { offer.votes = offer.votes.includes(YOU) ? offer.votes.filter((who) => who !== YOU) : [...offer.votes, YOU]; };
  offer = (title: Thing) => { if (!this.offers.some((one) => one.title.id === title.id)) this.offers.push({ title, by: YOU, why: '', votes: [YOU] }); };
  come = (night: Night) => { night.coming = night.coming.includes(YOU) ? night.coming.filter((who) => who !== YOU) : [...night.coming, YOU]; };
}
export const lineOf = ({ id, text, who, signs }: Said): ChatLine => ({ id, text, from: who === YOU ? undefined : face(who), signs: signs?.map(([sign, ...by]) => ({ sign, count: by.length, by: by.map((name) => (name === YOU ? undefined : face(name))) })) });
export const mean = (stars: Record<string, number>) => { const all = Object.values(stars); return (all.reduce((sum, one) => sum + one, 0) / all.length).toFixed(1); };
/** A title for the top of a page. */
export const heroOf = (one: Thing, more: Partial<Featured> = {}): Featured => ({ id: one.id, name: one.name, logo: one.logo, ...(one.kind === 'book' ? { cover: { art: one.tall, as: 'book' as const } } : { art: one.back ?? wideOf(one) }), tint: one.tint, ...more });

const offer = (id: string, by: string, why: string, ...votes: string[]): Offer => ({ title: thing(id), by, why, votes });
const done = (id: string, by: string, ago: number, stars: Record<string, number>, word?: Done['word']): Done => ({ title: thing(id), by, ago, stars, word });
const night = (id: string, days: number, time: string, line: string, title: string, ...coming: string[]): Night => ({ id, days, time, line, title: thing(title), coming });

export const clubs = $state<Club[]>([
  new Club({
    id: 'show', name: 'Sunday Mischief', line: 'One show at a time, two episodes an evening', rhythm: 'Every Sunday', now: thing('loki'), unit: 'Episode', picked: 'Mira', goal: 4,
    story: 'Mira has wanted to do this one with us since the summer.',
    parts: kept.parts.loki!.map(({ name, art }, i) => ({ name, art, to: i + 1 })), at: { [YOU]: 2, Mira: 4, Joss: 3, Devi: 2, Wren: 1 },
    said: [
      { who: 'Mira', at: 1, text: 'I have never felt so judged by an office', signs: [['😂', 'Joss', 'Devi']] }, { who: 'Devi', at: 1, text: 'The clock has more charm than half my family' },
      { who: 'Joss', at: 2, text: 'I want that desk. And that salad.', signs: [['❤️', 'Mira']] }, { who: 'Devi', at: 2, text: 'Pausing here on purpose. That ending!' },
      { who: 'Joss', at: 3, text: 'Right, I need to talk about the train' }, { who: 'Mira', at: 3, text: 'The colours in this one', signs: [['🔥', 'Joss']] }, { who: 'Mira', at: 4, text: 'Nobody speak to me until Sunday' },
    ],
    offers: [offer('lanterns', 'Devi', 'Two men in a car. Trust me.', 'Devi', 'Joss', 'Mira'), offer('killjoys', 'Mira', 'Five seasons, so think about it.', 'Mira', 'Devi'), offer('black-mirror', 'Joss', 'One each, and then we argue.', 'Joss'), offer('the-second-best-hospital-in-the-galaxy', 'Devi', 'Doctors, but with more eyes.'), offer('big-mouth', 'Joss', 'I know. I know!')],
    nights: [night('a', sunday, '20:30', 'Episodes 3 and 4', 'loki', 'Mira', 'Joss', 'Devi'), night('b', sunday + 7, '20:30', 'The last two', 'loki', 'Mira', 'Devi'), night('c', sunday + 14, '20:30', 'Whatever wins the vote', 'lanterns', 'Devi')],
    done: [done('cyberpunk-edgerunners', 'Joss', 1, { Mira: 5, Joss: 5, Devi: 4.5, Wren: 4, [YOU]: 5 }, ['Wren', 'I cried on a Sunday. Who allowed this']), done('the-gilded-age', 'Devi', 2, { Mira: 4, Joss: 3, Devi: 5, Wren: 4.5, [YOU]: 4 }, ['Devi', 'The hats alone']), done('inside-job', 'Wren', 3, { Mira: 3.5, Joss: 4, Devi: 3, Wren: 4.5, [YOU]: 4 }), done('adventure-time', YOU, 4, { Mira: 5, Joss: 4.5, Devi: 4, Wren: 5, [YOU]: 5 }, ['Mira', 'Should be taught in schools'])],
  }),
  new Club({
    id: 'book', name: 'Slow Readers', line: 'A book a month, and no hurry', rhythm: 'The last Sunday of the month', now: thing('book-magicians'), unit: 'Page', picked: 'Ana', goal: 3,
    story: 'Ana says it is for everyone who waited for a letter that never came.',
    parts: [67, 134, 201, 268, 335, 402].map((to) => ({ to })), at: { [YOU]: 2, Ana: 5, Noor: 3, Theo: 1 },
    said: [
      { who: 'Theo', at: 1, text: 'I already dislike him and I am having a great time', signs: [['😂', 'Ana', 'Noor']] }, { who: 'Noor', at: 2, text: 'I would fail that exam at the first door' }, { who: 'Ana', at: 2, text: 'It gets stranger. In the good way.' },
      { who: 'Noor', at: 3, text: 'Read this part with the lights on' }, { who: 'Ana', at: 5, text: 'I have thoughts. So many thoughts.' },
    ],
    offers: [offer('book-gideon', 'Noor', 'Swords, bones, terrible jokes.', 'Noor', 'Ana', 'Theo'), offer('book-circe', 'Ana', 'For the sea, and for the anger.', 'Ana', 'Noor'), offer('book-cerulean', 'Theo', 'Something kind, please.', 'Theo'), offer('book-annihilation', 'Noor', 'Short! And you will not sleep.', 'Ana'), offer('book-night-circus', 'Ana', 'It smells of caramel.')],
    nights: [night('a', sunday, '16:00', 'Up to page 201, with tea', 'book-magicians', 'Ana', 'Noor'), night('b', sunday + 21, '16:00', 'The end of it', 'book-magicians', 'Ana')],
    done: [done('book-howl', 'Ana', 1, { Ana: 5, Noor: 4.5, Theo: 5, [YOU]: 4.5 }, ['Theo', 'I want to live in that house']), done('book-achilles', 'Noor', 2, { Ana: 5, Noor: 5, Theo: 4, [YOU]: 5 }, ['Ana', 'Never again. Ten out of ten.']), done('book-martian', 'Theo', 3, { Ana: 3.5, Noor: 4, Theo: 5, [YOU]: 4 }), done('book-practical-magic', YOU, 4, { Ana: 4.5, Noor: 4, Theo: 3.5, [YOU]: 5 })],
  }),
  new Club({
    id: 'movie', name: 'One Pick Each', line: 'Whoever picks brings the snacks', rhythm: 'Every other Sunday', now: thing('practical-magic-2'), unit: 'Movie', picked: 'Ana', goal: 1,
    story: 'The first one was in October. Ana has been counting the days.',
    parts: [{ to: 1 }], at: { [YOU]: 0, Ana: 0, Mira: 1, Theo: 0, Wren: 0, Saskia: 0 },
    said: [{ who: 'Ana', at: 0, text: 'Midnight margaritas are not optional', signs: [['🔥', 'Mira', 'Wren', 'Theo']] }, { who: 'Theo', at: 0, text: 'I will bring the crisps. All of them.' }, { who: 'Mira', at: 1, text: 'Went to see it early. Not sorry.' }, { who: 'Mira', at: 1, text: 'The kitchen scene. That is all.' }],
    offers: [offer('wildwood', 'Wren', 'Every leaf is made by hand.', 'Wren', 'Mira', 'Theo', 'Saskia'), offer('forgotten-island', 'Theo', 'Come for the island.', 'Theo', 'Ana'), offer('wicker', 'Saskia', 'I know nothing about it. Perfect.', 'Saskia', 'Wren'), offer('other-mommy', 'Mira', 'With the lights on, please.', 'Mira'), offer('zootopia', 'Ana', 'The sloth still wins.')],
    nights: [night('a', sunday, '20:00', 'Ana picked it', 'practical-magic-2', 'Ana', 'Mira', 'Theo', 'Wren'), night('b', sunday + 14, '20:00', 'Whatever wins the vote', 'wildwood', 'Wren', 'Saskia')],
    done: [done('the-mummy-returns', 'Saskia', 1, { Ana: 4, Mira: 4.5, Theo: 4, Wren: 3, Saskia: 5, [YOU]: 5 }, ['Saskia', 'Cinema']), done('puss-in-boots', 'Theo', 2, { Ana: 4, Mira: 3.5, Theo: 5, Wren: 4, Saskia: 3, [YOU]: 4 }), done('practical-magic', YOU, 3, { Ana: 5, Mira: 5, Theo: 4, Wren: 5, Saskia: 4.5, [YOU]: 5 }, ['Mira', 'I am moving in with my aunts']), done('encanto', 'Wren', 4, { Ana: 4.5, Mira: 4, Theo: 4, Wren: 5, Saskia: 4, [YOU]: 4.5 })],
  }),
  new Club({
    id: 'game', name: 'No Spoilers, Oskar', line: 'The same game, everyone on their own sofa', rhythm: 'Every other Sunday', now: thing('game-dishonored'), unit: 'Mission', picked: 'Oskar', goal: 5,
    story: 'Oskar has finished it three times and swears to say nothing.',
    parts: Array.from({ length: 9 }, (_, i) => ({ to: i + 1 })), at: { [YOU]: 3, Oskar: 6, Devi: 5, Elio: 3 },
    said: [
      { who: 'Elio', at: 2, text: 'I was seen by everyone. Everyone.', signs: [['😂', 'Oskar', 'Devi']] }, { who: 'Devi', at: 3, text: 'Nobody noticed me and I have never been prouder' }, { who: 'Oskar', at: 3, text: 'Go over the roof. I said nothing.' },
      { who: 'Devi', at: 5, text: 'The party! I stayed for an hour' }, { who: 'Oskar', at: 6, text: 'I am typing very slowly so that I do not say it' },
    ],
    offers: [offer('game-a-short-hike', 'Devi', 'One evening, and you will feel better.', 'Devi', 'Elio'), offer('game-resident-evil-4', 'Oskar', 'I will hold your hand.', 'Oskar'), offer('game-gone-home', 'Elio', 'A house and a story.', 'Elio', 'Devi', 'Oskar'), offer('game-submerged', 'Devi', 'No fighting at all.')],
    nights: [night('a', sunday, '19:00', 'Mission 5, side by side', 'game-dishonored', 'Oskar', 'Devi'), night('b', sunday + 14, '19:00', 'The last ones', 'game-dishonored', 'Oskar')],
    done: [done('game-pumpkin-jack', 'Elio', 1, { Oskar: 3.5, Devi: 4, Elio: 5, [YOU]: 4 }), done('game-half-life-blue-shift', 'Oskar', 2, { Oskar: 5, Devi: 3.5, Elio: 4, [YOU]: 4 }, ['Oskar', 'Still perfect']), done('game-dear-esther-landmark-edition', 'Devi', 3, { Oskar: 2, Devi: 5, Elio: 4, [YOU]: 3.5 }, ['Oskar', 'I walked. That was it.'])],
  }),
]);
/** What you kept for later, to suggest or to pick. */
export const saved: Record<string, Thing[]> = { show: ['agatha-all-along', 'the-legend-of-vox-machina', 'love-death-robots', 'the-gilded-age'].map(thing), book: ['book-dune', 'book-hobbit', 'book-wicked', 'book-interview', 'book-hail-mary'].map(thing), movie: ['wonder-woman', 'casper', 'star-trek-into-darkness', 'gladiator'].map(thing), game: ['game-marvel-s-spider-man-miles-morales', 'game-tomb-raider-anniversary', 'game-adr1ft', 'game-the-alien-cube'].map(thing) };
export const savedFor = (club: Club) => saved[club.now?.kind ?? 'movie'] ?? [];

const units = { show: ['Episode', 8], movie: ['Movie', 1], book: ['Page', 6], game: ['Mission', 6] } as const;
/** A new one has people and something to begin with, and nothing was said yet. */
export function begin(name: string, who: string[], now: Thing) {
  const [unit, many] = units[now.kind];
  const club = new Club({ id: `new-${clubs.length}`, name, line: 'New today', rhythm: 'No evening yet', now, unit, picked: YOU, goal: 1, story: '', parts: Array.from({ length: many }, (_, i) => ({ to: unit === 'Page' ? (i + 1) * 60 : i + 1 })), at: Object.fromEntries([YOU, ...who].map((one) => [one, 0])), said: [], offers: [], nights: [], done: [] });
  clubs.unshift(club);
  return clubs[0]!;
}
export const everyone = friends.map(({ name }) => name);
/** What each take looks like, by its address: `1` where clubs live, `1-club` in one. */
export const shots: Record<string, string> = kept.shots ?? {};
/** The posters of all a club has to do with: what it is on, what it finished, and what is in the vote. */
export const wallOf = (club: Club) => [...new Set([club.now!, ...club.done.map(({ title }) => title), ...club.offers.map(({ title }) => title)].map(({ tall }) => tall))];
