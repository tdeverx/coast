// What there is to stick: every title with its stickers, drawn beforehand by `make/`. The titles and their pictures are someone's own library, so they are never in the repository: `make/` puts them in `LIBRARY`, and the page asks for them there.
export type Kind = 'logo' | 'name' | 'art' | 'cutout' | 'popout' | 'print' | 'pixel' | 'shape' | 'stamp' | 'thing' | 'number' | 'label' | 'colours';
export type Title = { name: string; medium: string; year?: number; kinds: Kind[]; poor?: 1 };
export type Library = { titles: Title[]; ready: string[]; who: string[]; clean: string[]; failed: [string, string][]; count: { covers: number; cover: number; wide: number; tried: number; why: [string, number][] }; times: Record<Kind, number>; models: [number, number]; all: number; stickers: number };
export type One = { id: string; finish: string };
export type Sheet = { name: string; line: string; ones: One[]; at: number };
/** Where a stuck one is, as a share of the wall from its middle, and how far it is turned. */
export type Stuck = One & { x: number; y: number; turn: number };

/** In the order a sheet takes them: eight at most, the first eight there are. */
export const kinds: [Kind, string, string][] = [
  ['logo', 'Logo', 'The title’s own logo. A pale one gets its darkest colour behind it.'],
  ['name', 'Made logo', 'For a title without one: its name, in lettering its genre picks.'],
  ['art', 'Ready-made cutout', 'Your Jellyfin already has it cut out, mostly from Fanart.'],
  ['cutout', 'Cutout', 'The ready-made one without the name. If there is none, lifted off the cover, only if it comes out clean.'],
  ['popout', 'Pop out', 'The same one, climbing out of a badge in the title’s colours.'],
  ['print', 'Screen print', 'The same one in four of the title’s colours, with dots.'],
  ['thing', 'The thing itself', 'A tape, a TV, a cartridge, a record, a book or an issue, with the title on it.'],
  ['pixel', 'Pixels', 'The same one, or else the cover, in 12 colours and about 40 pixels.'],
  ['shape', 'Shape', 'The artwork in a shape its genre picks: a coffin, a heart, a keyhole.'],
  ['number', 'Number', 'How long, how many pages, which part, or from when.'],
  ['stamp', 'Postage stamp', 'The artwork, worth the year it came out.'],
  ['label', 'Facts', 'What is in it, like on a packet.'],
  ['colours', 'Colours', 'The five colours of its cover, as a sunset or a rainbow.'],
];
export const kindOf = (id: string) => id.split('/')[1] as Kind;

const chance = (text: string) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32; };
/** How rare each one is when nobody picks: out of a hundred. */
const odds: [string, number][] = [['plain', 38], ['shiny', 26], ['holo', 12], ['glitter', 10], ['glow', 8], ['gold', 6]];
export const finishFor = (id: string) => { let at = chance(`${id}!`) * 100; return odds.find(([, much]) => (at -= much) < 0)?.[0] ?? 'plain'; };
export const sheetOf = ({ titles }: Library, at: number): Sheet => { const { name, medium, year, kinds: has } = titles[at]!; return { name, line: [medium, year].filter(Boolean).join(' · '), at, ones: kinds.filter(([kind]) => has.includes(kind)).slice(0, 8).map(([kind]) => ({ id: `${at}/${kind}`, finish: finishFor(`${at}/${kind}`) })) }; };

const pages = new Map<number, Promise<HTMLImageElement>>();
const page = (at: number) => { let there = pages.get(at); if (!there) { const image = new Image(); image.src = `${at}.webp`; pages.set(at, there = image.decode().then(() => image)); } return there; };
/** The picture of one sticker, cut from the page its title has. */
export const artOf = (library: Library) => async (id: string) => {
  const [at, kind] = id.split('/'), i = library.titles[Number(at)]?.kinds.indexOf(kind as Kind) ?? -1; if (i < 0) throw new Error(id);
  const from = await page(Number(at)), canvas = document.createElement('canvas'), size = 420; canvas.width = canvas.height = size; canvas.getContext('2d')!.drawImage(from, (i % 4) * size, Math.floor(i / 4) * size, size, size, 0, 0, size, size); return canvas;
};
