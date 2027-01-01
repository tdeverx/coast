// The four pictures of one title: what there is to pick from, what is saved, and what someone is trying. No looks in here.
import real from 'virtual:artwork';
import { from } from '../for-you/media';

export const slots = ['poster', 'background', 'logo', 'thumb'] as const;
export type Slot = (typeof slots)[number];
export const names: Record<Slot, string> = { poster: 'Poster', background: 'Background', logo: 'Logo', thumb: 'Thumbnail' };
/** Where the pictures of a title meet: its card upright, lying down and large, and the top of its page. */
export const places = ['upright', 'lying', 'large', 'page'] as const;
export type Place = (typeof places)[number];
/** `lang` is the language of the words on it, and nothing when it has none. `large` is for what fills the screen. */
export type Option = { id: string; art: string; large?: string; w: number; h: number; lang: string };
export type Found = { id: string; name: string; kind: 'film' | 'series'; facts: string[]; story: string; options: Record<Slot, Option[]>; /** Where its real pictures are, by name: those to pick from, and then the ones that fill the screen. */ first?: string[]; later?: string[] };

/** Without real artwork: a made-up title that borrows its pictures from the others. None of them has a logo, so its name stays in words. */
const sample = (): Found[] => {
  const one = (art: string, i: number, w: number, h: number, lang = i % 4 === 3 ? 'fr' : 'en'): Option => ({ id: `${i}`, art, w: i % 3 ? w : w / 2, h: i % 3 ? h : h / 2, lang }), titles = from(0);
  return [{ id: 'made-up', name: titles[0]!.name, kind: 'film', facts: ['2026', 'Mystery'], story: '', options: {
    poster: titles.map(({ tall }, i) => one(tall!, i, 2000, 3000)), background: titles.map(({ wide }, i) => one(wide!, i, 3840, 2160, '')),
    logo: [], thumb: titles.toReversed().map(({ wide }, i) => one(wide!, i, 1920, 1080)),
  } }];
};
export const all: Found[] = real ?? sample();

/** The pictures that are in, by name. */
let loaded = $state.raw<Record<string, string>>({});
const load = async (files: string[]) => {
  const all = await Promise.all(files.map(async (file) => (await fetch(file)).json() as Promise<Record<string, string>>));
  const urls = all.flatMap((one) => Object.entries(one)).map(([name, data]) => [name, URL.createObjectURL(new Blob([Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (sign) => sign.charCodeAt(0))], { type: 'image/webp' }))] as const);
  loaded = { ...loaded, ...Object.fromEntries(urls) };
};
const asked = new Set<string>();
/** Brings in the pictures of a title, once. The large ones follow by themselves, and the small one stands there until then. */
export async function bring({ id, first, later }: Found) { if (!first || asked.has(id)) return; asked.add(id); const [best = [], ...rest] = (later ?? []).map((file) => [file]); await load([...first, ...best]); void (async () => { for (const file of rest) await load(file); })(); }
/** The address of a picture, as large as it is there. */
export const artOf = (one: Option | undefined, large = false): string | undefined => one && ((large && one.large ? loaded[one.large] : undefined) ?? loaded[one.art] ?? (real ? undefined : one.art));

/** In the order someone looks through them: words they can read, then none, then every other language. */
export const shelves = (options: Option[]) => [
  { id: 'own', name: 'English', options: options.filter(({ lang }) => lang === 'en') },
  { id: 'none', name: 'No words on them', options: options.filter(({ lang }) => !lang) },
  { id: 'other', name: 'Other languages', options: options.filter(({ lang }) => lang && lang !== 'en') },
].filter((shelf) => shelf.options.length);

/** What is picked by hand. A slot that is missing here is automatic: Coast picks the best one itself, also when a better one comes along. */
type Picked = Partial<Record<Slot, string>>;
export class Picking {
  readonly title: Found;
  saved = $state.raw<Picked>({});
  now = $state.raw<Picked>({});
  place = $state<Place>('large');
  constructor(title: Found) { this.title = title; }
  /** The best of each is the first. */
  automatic = (slot: Slot): Option | undefined => this.title.options[slot][0];
  /** The one that shows in this slot, now or as it is saved. */
  of = (slot: Slot, from: Picked = this.now): Option | undefined => this.title.options[slot].find(({ id }) => id === from[slot]) ?? this.automatic(slot);
  readonly changed: Slot[] = $derived(slots.filter((slot) => this.now[slot] !== this.saved[slot]));
  /** Nothing is saved by this. The preview goes to where the picture can be seen, and stays if it is there already. */
  pick = (slot: Slot, id?: string) => {
    this.now = { ...this.now, [slot]: id };
    if (slot === 'poster') this.place = 'upright';
    else if (slot === 'thumb') this.place = 'lying';
    else if (this.place !== 'page') this.place = 'large';
  };
  save = () => { this.saved = this.now; };
  undo = () => { this.now = this.saved; };
}
