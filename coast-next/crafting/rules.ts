/**
 * How watching becomes something to share. All of it is worked out: any three things bake, any two brew, and no recipe is written down anywhere.
 */
import { allowed, genres, ingredients, plain, type Effect, type Ingredient, type Taste } from './ingredients';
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
export function dropsOf(title: Watch, seen: number, many = 4): Drop[] {
  const all = givesOf(title);
  return Array.from({ length: Math.min(many, all.length) }, (_, i) => { const one = all[(seen * (many + 1) + i) % all.length]!; return { id: `${title.id}-${seen}-${i}`, ...one, from: title.id, title: title.name }; });
}

/* What it does. */
export const effects: Record<Effect, { name: string; says: string; line: string }> = {
  big: { name: 'Big reactions', says: 'every reaction comes in as big as a head', line: 'Reactions arrive as fruit and bounce off the table.' },
  ember: { name: 'Glow', says: 'the room turns warm and sparks drift up', line: 'Warm light, and sparks over the picture.' },
  frost: { name: 'Snow', says: 'it snows, on the table too', line: 'Snow falls, and settles on whatever stands there.' },
  tide: { name: 'Rain', says: 'rain runs down behind the picture', line: 'Rain, and light like water over the table.' },
  hush: { name: 'Hush', says: 'everything but the picture goes dark', line: 'The room goes dark and nobody can type.' },
  luck: { name: 'Luck', says: 'there is one better card in the next pack for each of you', line: 'One better card in everyone’s next pack.' },
  echo: { name: 'Echo', says: 'everyone at the table gets the same card', line: 'The same card for all who stay until the end.' },
  dare: { name: 'Who is it?', says: 'a light picks one of you, who wins something', line: 'A light looks for one of you, and stops at the credits.' },
};
export const twists: Record<Taste, { name: string; says: string; gives: string }> = {
  sweet: { name: 'All along', says: 'from the first minute to the credits', gives: 'right away' },
  sour: { name: 'In bursts', says: 'each time someone reacts', gives: 'once three of you have reacted' },
  bitter: { name: 'In the dark', says: 'but only in the dark scenes', gives: 'but it stays a secret until the credits' },
  warm: { name: 'Slowly', says: 'a little more with every minute', gives: 'if you stay until the credits' },
  cool: { name: 'Again', says: 'and once more the next time you meet', gives: 'and once more the next time you meet' },
};
/** These hand something out. The others change the room. */
export const givesSomething = (does: Effect) => does === 'luck' || does === 'echo' || does === 'dare';
/** When it works, in the words that fit what it does. */
export const whenOf = (does: Effect, twist: Taste) => twists[twist][givesSomething(does) ? 'gives' : 'says'];
export type Strength = 'gentle' | 'good' | 'strong';
export const strengths: Record<Strength, string> = { gentle: 'Gentle', good: 'Good', strong: 'Strong' };

/* How it is called. */
const words = (text: string) => text.replace(/(^|[ -])\p{L}/gu, (letter) => letter.toUpperCase());
const like: Record<string, string> = { night: 'Late', midnight: 'Midnight', grief: 'Long', curse: 'Cursed', mystery: 'Mysterious', snow: 'Snowed-in', magic: 'Enchanted', haunted: 'Haunted', 'haunted house': 'Haunted', memory: 'Half-remembered', comedy: 'Laughing', 'dark comedy': 'Wicked', witty: 'Witty', whodunit: 'Suspicious', insomnia: 'Sleepless', nature: 'Wild', 'missing person': 'Missing', stranded: 'Stranded', summer: 'Summer', heist: 'Stolen', getaway: 'Runaway', 'love letter': 'Unsent', farewell: 'Farewell', storm: 'Stormy', childhood: 'Little', 'coming of age': 'Young', '1950s': 'Fifties', astronomy: 'Starry', space: 'Weightless', sea: 'Deep Sea', 'mistaken identity': 'Mistaken', 'artificial intelligence': 'Electric', robot: 'Clockwork', 'found family': 'Adopted', 'sibling relationship': 'Older Sister’s', 'father daughter relationship': 'Dad’s', family: 'Sunday', medieval: 'Royal' };
const thing: Record<string, string> = { night: 'Night', grief: 'Goodbye', storm: 'Storm', snow: 'Snowfall', 'missing person': 'Stranger', stranded: 'Castaway', 'slow burn': 'Slow Burn', 'father daughter relationship': 'Dad', 'sibling relationship': 'Sisters', 'found family': 'Crew', 'coming of age': 'Growing Pains', whodunit: 'Suspect', witty: 'Wisecrack', insomnia: 'Insomnia', 'artificial intelligence': 'Machine', 'love letter': 'Love Letter', '1950s': 'Jukebox', 'dark comedy': 'Punchline', medieval: 'Kingdom', space: 'Orbit', sea: 'Undertow', nature: 'Wilderness', family: 'Reunion', village: 'Village' };
/** Any tag can be on a label: what is not in the lists is said as it is. */
export const likeOf = (tag: string) => like[tag] ?? words(tag);
export const thingOf = (tag: string) => thing[tag] ?? words(tag);

export type CakeKind = 'layer' | 'torte' | 'dome' | 'ring' | 'naked';
export type BeerKind = 'stout' | 'red' | 'pale' | 'sour' | 'wheat';
export type Made = {
  id: string;
  place: 'bakery' | 'brewery';
  name: string;
  /** What it is, like a layer cake or a stout. */
  what: string;
  kind: CakeKind | BeerKind;
  parts: Drop[];
  does: Effect;
  /** A second thing it does, because what went in did not agree. */
  also?: Effect;
  twist: Taste;
  strength: Strength;
  night: number;
  /** How many nights it stood, for a beer. */
  stood: number;
  /** Slices, or bottles, that are left. */
  left: number;
};

const cakes: Record<CakeKind, string> = { layer: 'Layer Cake', torte: 'Torte', dome: 'Dome', ring: 'Ring Cake', naked: 'Sponge' };
/** What goes on top decides the shape, because it has to hold it. */
const holds: Record<Ingredient['form'], CakeKind> = { crystal: 'layer', berry: 'layer', bramble: 'naked', leaf: 'naked', rose: 'dome', blossom: 'dome', citrus: 'ring', stick: 'torte', anise: 'torte', bean: 'torte', chilli: 'layer', comb: 'naked', pearl: 'dome', nut: 'ring', thread: 'torte' };
const beers: Record<BeerKind, string> = { stout: 'stout', red: 'red ale', pale: 'pale ale', sour: 'sour', wheat: 'wheat beer' };

/** Two that taste alike make it stronger, and so does something only few titles have. Three that have nothing in common do a second thing instead. */
function mixed(parts: Drop[], rare: (id: string) => boolean) {
  const tastes = parts.map(({ what }) => what.taste), kinds = new Set(tastes).size;
  const points = Number(kinds < tastes.length) + Number(parts.some(({ what }) => rare(what.id))) + Number(new Set(parts.map(({ from }) => from)).size === parts.length);
  const strength: Strength = points > 2 ? 'strong' : points > 0 ? 'good' : 'gentle';
  return { strength, odd: kinds === tastes.length };
}
const other = (parts: Drop[], not: Effect) => parts.map(({ what }) => what.does).reverse().find((one) => one !== not);

/** What a cake would be: the sponge says what it does, the filling when, the top how it looks. */
export function bake(parts: Drop[], night: number, rare: (id: string) => boolean = () => false): Made {
  const [sponge, filling, top] = parts as [Drop, Drop, Drop], kind = holds[top.what.form], { strength, odd } = mixed(parts, rare);
  return {
    id: `cake-${parts.map(({ id }) => id).join('.')}`, place: 'bakery', kind, what: cakes[kind],
    name: `${likeOf(top.tag)} ${sponge.what.short} ${cakes[kind]}`,
    parts, does: sponge.what.does, also: odd ? other(parts, sponge.what.does) : undefined, twist: filling.what.taste, strength, night, stood: 0, left: 8,
  };
}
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
/** Two things and some water. What is watched while it stands goes in too, one a night. */
export function brew(parts: Drop[], night: number, rare: (id: string) => boolean = () => false): Made {
  const [body, second, ...nights] = parts as [Drop, Drop, ...Drop[]], { strength } = mixed(parts, rare), kind = beerOf(parts), last = nights.at(-1) ?? second;
  const again = nights.some(({ what }) => what.does === body.what.does), also = other(nights, body.what.does);
  return {
    id: `beer-${parts.map(({ id }) => id).join('.')}`, place: 'brewery', kind, what: `${last.what.short} ${beers[kind]}`,
    name: `${likeOf(last.tag)} ${thingOf(body.tag)}`,
    parts, does: body.what.does, also: again ? undefined : also, twist: second.what.taste, strength: again || nights.length > 2 && strength === 'good' ? 'strong' : strength, night, stood: nights.length, left: 1,
  };
}
/** All of it in a sentence. */
export const saysOf = ({ does, also, twist }: Pick<Made, 'does' | 'also' | 'twist'>) => { const says = effects[does].says; return `${says[0]!.toUpperCase()}${says.slice(1)}, ${whenOf(does, twist)}.${also ? ` And ${effects[also].says}.` : ''}`; };
/** How many titles in the library could give each one. What only one in ten can is rare here, whatever it is elsewhere. */
export function rareIn(all: Pick<Watch, 'tags' | 'genres' | 'year'>[]) {
  const counts = new Map<string, number>();
  for (const title of all) for (const { what } of givesOf(title)) counts.set(what.id, (counts.get(what.id) ?? 0) + 1);
  return (id: string) => (counts.get(id) ?? 0) * 10 <= all.length;
}
/** Always the same for the same thing, so a cake looks the same tomorrow. */
export function chance(seed: string) {
  let h = 2166136261;
  for (const letter of seed) h = Math.imul(h ^ letter.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
