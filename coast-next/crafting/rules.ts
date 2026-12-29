/**
 * How watching becomes something to share. All of it is worked out: anything goes in, and no recipe is written down anywhere.
 */
import { allowed, genres, ingredients, plain, type Effect, type Ingredient } from './ingredients';
import type { Watch } from './titles';

/** One of something, with the exact tag it came from and the title that had it. */
export type Drop = { id: string; what: Ingredient; tag: string; from: string; title: string };

const byTag = new Map(ingredients.flatMap((one) => one.tags.map((tag) => [tag, one] as const)));
/** Everything a title could give, one for each family. */
export function givesOf({ tags, genres: kinds, year }: Pick<Watch, 'tags' | 'genres' | 'year'>): { what: Ingredient; tag: string }[] {
  const found = tags.filter(allowed).flatMap((tag) => { const what = byTag.get(tag.toLowerCase()); return what ? [{ what, tag }] : []; });
  const each = found.filter(({ what }, i) => found.findIndex((one) => one.what === what) === i);
  if (each.length) return each;
  const kind = kinds.find((one) => genres[one]);
  if (kind) return [{ what: ingredients.find(({ id }) => id === genres[kind])!, tag: kind.toLowerCase() }];
  return [{ what: plain(year), tag: `${Math.floor(year / 10) * 10}s` }];
}
/** What falls once it is over. A title seen before starts further along its list, so a long show never gives the same twice in a row. */
export function dropsOf(title: Watch, seen: number, many = 5): Drop[] {
  const all = givesOf(title);
  return Array.from({ length: Math.min(many, all.length) }, (_, i) => { const one = all[(seen * (many + 1) + i) % all.length]!; return { id: `${title.id}-${seen}-${i}`, ...one, from: title.id, title: title.name }; });
}

/* What it does. */
export const effects: Record<Effect, string> = {
  big: 'every reaction comes in as big as a head',
  ember: 'the room turns warm and sparks drift up',
  frost: 'it snows, on the table too',
  tide: 'rain runs down behind the picture',
  hush: 'everything but the picture goes dark',
  luck: 'there is one better card in everyone’s next pack',
  echo: 'everyone at the table gets the same card',
  dare: 'a light picks one of you, who wins something',
};
/** What can go wrong. Funny, never mean, and gone by the credits. */
export type Curse = 'over' | 'jumps' | 'stares' | 'tiny';
export const curses: Record<Curse, { like: string; says: string }> = {
  over: { like: 'Upside-down', says: 'Whoever drinks it sees the movie the wrong way up' },
  jumps: { like: 'Hiccuping', says: 'Nothing on the table will stand still' },
  stares: { like: 'Staring', says: 'It looks back at you, and nobody knows why' },
  tiny: { like: 'Tiny', says: 'Everyone who drinks it is this small until the credits' },
};
export type Grade = 'plain' | 'rare' | 'cursed';

/* How it is called. */
const words = (text: string) => text.replace(/(^|[ -])\p{L}/gu, (letter) => letter.toUpperCase());
const like: Record<string, string> = { night: 'Late', midnight: 'Midnight', grief: 'Long', curse: 'Cursed', mystery: 'Mysterious', snow: 'Snowed-in', magic: 'Enchanted', haunted: 'Haunted', 'haunted house': 'Haunted', memory: 'Half-remembered', comedy: 'Laughing', 'dark comedy': 'Wicked', witty: 'Witty', whodunit: 'Suspicious', insomnia: 'Sleepless', nature: 'Wild', 'missing person': 'Missing', stranded: 'Stranded', summer: 'Summer', heist: 'Stolen', getaway: 'Runaway', 'love letter': 'Unsent', farewell: 'Farewell', storm: 'Stormy', childhood: 'Little', 'coming of age': 'Young', '1950s': 'Fifties', astronomy: 'Starry', space: 'Weightless', sea: 'Deep Sea', 'mistaken identity': 'Mistaken', 'artificial intelligence': 'Electric', robot: 'Clockwork', 'found family': 'Adopted', 'sibling relationship': 'Older Sister’s', 'father daughter relationship': 'Dad’s', family: 'Sunday', medieval: 'Royal' };
const thing: Record<string, string> = { night: 'Night', grief: 'Goodbye', storm: 'Storm', snow: 'Snowfall', 'missing person': 'Stranger', stranded: 'Castaway', 'slow burn': 'Slow Burn', 'father daughter relationship': 'Dad', 'sibling relationship': 'Sisters', 'found family': 'Crew', 'coming of age': 'Growing Pains', whodunit: 'Suspect', witty: 'Wisecrack', insomnia: 'Insomnia', 'artificial intelligence': 'Machine', 'love letter': 'Love Letter', '1950s': 'Jukebox', 'dark comedy': 'Punchline', medieval: 'Kingdom', space: 'Orbit', sea: 'Undertow', nature: 'Wilderness', family: 'Reunion', village: 'Village' };
/** Any tag can be on a label: what is not in the lists is said as it is. */
export const likeOf = (tag: string) => like[tag] ?? words(tag);
export const thingOf = (tag: string) => thing[tag] ?? words(tag);

export type BeerKind = 'stout' | 'red' | 'pale' | 'sour' | 'wheat';
export type Made = {
  id: string;
  name: string;
  /** What it is, like a stout. */
  what: string;
  kind: BeerKind;
  parts: Drop[];
  does: Effect;
  /** A second thing it does. Only a rare one does both. */
  also?: Effect;
  grade: Grade;
  curse?: Curse;
  night: number;
  /** How often it was stirred. */
  turns: number;
};

const beers: Record<BeerKind, string> = { stout: 'stout', red: 'red ale', pale: 'pale ale', sour: 'sour', wheat: 'wheat beer' };

const hex = (colour: string) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16) / 255) as [number, number, number];
/** Colours in a drink darken each other, as in a real one, and the last one in still shows most. */
export function juiceOf(parts: { what: Ingredient }[]): string {
  if (!parts.length) return '#d9b25a';
  const weight = parts.map((_, i) => 1 + i * 0.35), sum = weight.reduce((a, b) => a + b);
  const each = [0, 1, 2].map((c) => Math.exp(parts.reduce((all, { what }, i) => all + Math.log(Math.max(0.02, hex(what.juice)[c]!)) * weight[i]!, 0) / sum));
  return `#${each.map((one) => Math.round(one * 255).toString(16).padStart(2, '0')).join('')}`;
}
export const lightOf = (colour: string) => { const [r, g, b] = hex(colour); return 0.3 * r + 0.59 * g + 0.11 * b; };
/** Its style comes from its colour and its taste. */
export function beerOf(parts: { what: Ingredient }[]): BeerKind {
  const juice = juiceOf(parts), light = lightOf(juice), [r, , b] = hex(juice);
  if (light < 0.24) return 'stout';
  if (parts.filter(({ what }) => what.taste === 'sour').length * 2 >= parts.length) return 'sour';
  if (r > 0.55 && light < 0.5) return 'red';
  return b > 0.45 ? 'wheat' : 'pale';
}
/** The first thing in says what it does, the last one gives it its name and its style. Nothing is written down per recipe. */
export function brew(parts: Drop[], { night = 1, turns = 0, fate = { grade: 'plain' } as Fate } = {}): Made {
  const first = parts[0]!, last = parts.at(-1)!, kind = beerOf(parts), { grade, curse } = fate;
  return {
    id: `${parts.map(({ id }) => id).join('.')} ${turns} ${curse ?? grade}`, kind, what: `${last.what.short} ${beers[kind]}`, name: `${curse ? curses[curse].like : likeOf(last.tag)} ${thingOf(first.tag)}`,
    parts, does: first.what.does, also: parts.map(({ what }) => what.does).reverse().find((one) => one !== first.what.does), grade, curse, night, turns,
  };
}
/** What someone who drinks it is in for, in a sentence. */
export const saysOf = ({ does, also, grade, curse }: Pick<Made, 'does' | 'also' | 'grade' | 'curse'>) => curse ? `${curses[curse].says}.` : `Pour it at a party and ${effects[does]}${grade === 'rare' && also ? `, and ${effects[also]}` : ''}.`;

/* Luck. Every turn of the spoon turns it into something else, so what counts is when someone stops. */
export type Fate = { grade: Grade; curse?: Curse };
/** Turns it takes before it can be poured. */
export const least = 2;
/** The turn at which it boils over. Never before the sixth, and nobody can know. */
export const boilsAt = (seed: string) => 6 + Math.floor(chance(`${seed} boils`)() * 5);
/**
 * What it would be if someone stopped now. After every ordinary one the next is a little likelier to be something, and the longer it is stirred
 * the likelier that is a curse. The pot shows that there is something, never which.
 */
export function fateAt(seed: string, turn: number, dull = 0): Fate {
  const next = chance(`${seed} turn ${turn}`), pick = () => (Object.keys(curses) as Curse[])[Math.floor(next() * 4)]!;
  if (turn >= boilsAt(seed)) return { grade: 'cursed', curse: pick() };
  if (turn < least || next() > 0.24 + Math.min(dull, 3) * 0.16) return { grade: 'plain' };
  return next() < 0.68 - turn * 0.03 ? { grade: 'rare' } : { grade: 'cursed', curse: pick() };
}
/** Always the same for the same thing, so a cake looks the same tomorrow. */
export function chance(seed: string) {
  let h = 2166136261;
  for (const letter of seed) h = Math.imul(h ^ letter.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
