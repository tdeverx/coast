// What there is to stick: every title with its stickers, drawn beforehand by `make/`. The titles and their pictures are someone's own library, so they are never in the repository: `make/` puts them in `LIBRARY`, and the page asks for them there.
import { bareId, layered, layerOf } from './layers.js';

export type Kind = 'logo' | 'name' | 'art' | 'cutout' | 'popout' | 'echo' | 'shape' | 'stamp' | 'thing' | 'number' | 'label' | 'colours';
/** `family`: this one is a settled pack, and what each thing in it is. `pack`: the few it gives, chosen once and kept. `picked`: ground, front, third, light, dark. `foil`: the three a holo or glitter one shines in. `pulled`: every colour found, with how much of the artwork it is out of a thousand. */
export type Title = { name: string; medium: string; year?: number; kinds: Kind[]; pack: Kind[]; poor?: 1; family?: string[]; age: number; when?: string; about: string[]; genre?: string; by: By; mood: Mood; picked: string[]; foil: string[]; pulled: [string, number][]; from_: ('cover' | 'wide' | 'logo' | 'cutout')[] };
/** What picked the lettering. `when`: when it is set, nothing if nobody says so. `age`: how old the print looks, from 0 to 1, by the year it came out and nothing else. */
export type By = 'era' | 'theme' | 'genre' | 'medium';
export type Mood = 'vibrant' | 'mixed' | 'one' | 'dark' | 'muted' | 'pale' | 'bw' | 'none';
/** One of everything, drawn by `make/examples.cjs`: `at` is where in examples.webp, ten across. `borrowed`: no title of that genre was there, so another one stands in. */
export type Examples = { all: number; fonts: { name: string; picks: string[]; borrowed: boolean; of: string[]; at: number[] }[]; shapes: { name: string; picks: string[]; borrowed: boolean[]; of: string[]; at: number[] }[]; kinds: { kind: Kind; name?: string; of: string; at: number }[]; finishes: string[]; themes: { key: string; name: string; at: number[] }[] };
/** `versions`: the packs photographed in every finish by `make/versions.cjs`, one line a title in versions.webp. `full`: shows with seven or eight. */
/** Titles where the rules pull apart, drawn by `make/rules.cjs`: one line each in rules.webp. */
export type Ruled = { at: number; says: string }[];
/** Logos for the takes: the first `shown` stand for all kinds of shapes, all in logos.webp. `also`: its second theme. `was`: the theme it had before `make/about.py` weighed them, `told`: one of the few the page names. `stuff`: a logo in every material, six across in stuff.webp, and the last has no theme. `edges`: every border in edges.webp, ten across, `own` is how many titles the rules give it to. */
export type Logos = { all: { name: string; year?: number; theme?: string; also?: string; genres?: string[]; set?: string; was?: string; told?: 1; picked: string[]; size: [number, number] }[]; shown: number; across: number; cell: [number, number]; edges: { name: string; on: string; own: number }[]; themes: Record<string, string>; stuff: { theme: string | null; on: string }[] };
export type Library = { logos?: Logos; rules: Ruled; said: Record<'set' | 'many' | 'about' | By, number>; titles: Title[]; ready: string[]; who: string[]; clean: string[]; failed: [string, string][]; count: { covers: number; cover: number; wide: number; tried: number; why: [string, number][] }; times: Record<Kind, number>; models: [number, number]; all: number; stickers: number; shows: { all: number; full: number }; versions: { at: number; on: string[] }[]; examples: Examples };
export type One = { id: string; finish: string };
export type Sheet = { name: string; line: string; ones: One[]; at: number };
/** Where a stuck one is, as a share of the wall from its middle, and how far it is turned. */
export type Stuck = One & { x: number; y: number; turn: number };

/** Every kind there is, the three weakest last: those are in no pack. Which of them a title gives is in its `pack`. */
export const kinds: [Kind, string, string][] = [
  ['logo', 'Logo', 'The title’s own logo. If any of it would be white on white, one of its colours goes behind it.'],
  ['name', 'Made logo', 'For a title without one: its name, in lettering picked by when it’s set, else its themes, else its genre.'],
  ['art', 'Ready-made cutout', 'Your Jellyfin already has it cut out, mostly from Fanart.'],
  ['popout', 'Pop out', 'The cutout, a little of it sticking out of the shape its genre picks, in the title’s colours. Behind it is what the title is about, else rays or dots, and in a round one the name round it.'],
  ['echo', 'Echo', 'The cutout, with its own outline twice behind it in two of its colours.'],
  ['thing', 'The thing itself', 'A tape, a TV, a cartridge, a record, a book or an issue, with the title on it.'],
  ['shape', 'Shape', 'The artwork in a shape its genre picks: a coffin, a heart, a keyhole.'],
  ['number', 'Number', 'How long, how many pages, which part, or from when.'],
  ['stamp', 'Postage stamp', 'The artwork, worth the year it came out.'],
  ['cutout', 'Cutout', 'The ready-made one without the name. If there is none, lifted off the cover, only if it comes out clean.'],
  ['label', 'Facts', 'What is in it, like on a packet.'],
  ['colours', 'Colours', 'Five colours of its artwork, as a sunset or a rainbow.'],
];
/** What an artwork can be like, and what is done about it. */
export const moods: [Mood, string, string][] = [
  ['vibrant', 'All vibrant', 'Vibrant next to vibrant. Even the light and the dark keep some colour.'],
  ['mixed', 'Vibrant and muted', 'A muted ground, so the vibrant one in front stands out.'],
  ['one', 'One colour', 'The same colour twice, one lighter and one deeper.'],
  ['dark', 'Dark, with something bright', 'A deep ground with the brightest colour in front.'],
  ['muted', 'Muted', 'It stays muted. Nothing is made louder than it is.'],
  ['pale', 'Pale', 'A soft ground, and the strongest colour there is in front.'],
  ['bw', 'Black and white', 'Greys only. No colour is made up.'],
  ['none', 'No artwork', 'Nothing to look at, so its name picks them.'],
];
export const kindOf = (id: string) => bareId(id).split('/')[1] as Kind;

const chance = (text: string) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32; };
/** How rare each one is when nobody picks: out of a hundred. Glitter comes on top of one in six, whatever it is printed on. */
const odds: [string, number][] = [['plain', 38], ['shiny', 26], ['holo', 18], ['glow', 10], ['gold', 8]];
export const finishFor = (id: string) => { let at = chance(`${id}!`) * 100; return [odds.find(([, much]) => (at -= much) < 0)?.[0] ?? 'plain', ...(chance(`glitter ${id}`) < 1 / 6 ? ['glitter'] : [])].join('+'); };
/** Who picked a title's lettering, in words. */
export const chose: Record<By, string> = { era: 'When it’s set', theme: 'Its theme', genre: 'Its genre', medium: 'Its type' };
/** What an era is called, where its lettering is shown. */
export const eras: Record<string, string> = { stone: 'the Stone Age', ancient: 'antiquity', medieval: 'the Middle Ages', sail: 'the age of sail', century19: 'the 19th century', deco: 'the 1920s and 30s', forties: 'the 1940s', fifties: 'the 1950s', sixties: 'the 1960s', seventies: 'the 1970s', eighties: 'the 1980s', nineties: 'the 1990s', future: 'the future' };
export const setIn = ({ when }: Title) => when ?? 'Nobody says';
/** The three colours of a title's foil, from 0 to 1. */
export const tintOf = (library: Library) => (id: string) => library.titles[Number(id.split('/')[0])]?.foil.map((colour) => [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255));
export const sheetOf = ({ titles }: Library, at: number): Sheet => { const { name, medium, year, pack } = titles[at]!; return { name, line: [medium, year].filter(Boolean).join(' · '), at, ones: pack.map((kind) => ({ id: `${at}/${kind}`, finish: finishFor(`${at}/${kind}`) })) }; };

/** Only the latest few stay, since a whole library of them unpacked is over half a gigabyte. */
const pages = new Map<number, Promise<HTMLImageElement>>();
const page = (at: number) => { let there = pages.get(at); if (there) { pages.delete(at); pages.set(at, there); } else { if (pages.size > 11) pages.delete(pages.keys().next().value!); const image = new Image(); image.src = `${at}.webp`; pages.set(at, there = image.decode().then(() => image)); } return there; };
/** The picture of one sticker, cut from the page its title has. */
export const artOf = (library: Library) => async (id: string) => {
  const [at, kind] = bareId(id).split('/'), i = library.titles[Number(at)]?.kinds.indexOf(kind as Kind) ?? -1; if (i < 0) throw new Error(id);
  const from = await page(Number(at)), canvas = document.createElement('canvas'), size = 420; canvas.width = canvas.height = size; canvas.getContext('2d', { willReadFrequently: true })!.drawImage(from, (i % 4) * size, Math.floor(i / 4) * size, size, size, 0, 0, size, size); return layered(canvas, layerOf(id), library.titles[Number(at)]!.picked, library.titles[Number(at)]!.age);
};
