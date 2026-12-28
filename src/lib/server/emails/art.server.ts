// The pictures of titles as an email carries them: cut to where they stand, in the colours a mail app can't work out itself.
import sharp, { type Sharp } from 'sharp';
import { artworkSource } from '#lib/media/artwork-copies.server.js';
import { sizedArtwork } from '#lib/media/artwork-sizes.js';
import { CARD } from '../mail/letter';
import type { Pair, Picture } from '../mail/pieces';

export type Pictured = { id: string; poster?: string | null; backdrop?: string | null };
type Way = 'day' | 'night';
const WAIT_MS = 8000, PIXELS = 60_000_000, KEPT = 400;
/** by hand: twice as large as they are shown */
const TOP = [880, 528] as const, TICKET = [600, 260] as const, ROW = [168, 252] as const, POSTER = [264, 396] as const, WIDE = [812, 457] as const;
const rgb = (hex: string) => hex.slice(1).match(/../g)!.map((part) => parseInt(part, 16));
const save = async (picture: Sharp) => (await picture.jpeg({ quality: 78, mozjpeg: true }).toBuffer()).toString('base64');
/** Down to the colour of the card, along the same smooth curve as Coast's skies. */
function fade(way: Way, begins: number) {
  const [width, height] = TOP, stops = Array.from({ length: 13 }, (_, i) => { const at = i / 12; return `<stop offset="${begins + (0.97 - begins) * at}" stop-color="rgb(${rgb(CARD[way]).join()})" stop-opacity="${at * at * (3 - 2 * at)}"/>`; }).join('');
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="f" x2="0" y2="1">${stops}</linearGradient></defs><rect width="100%" height="100%" fill="url(#f)"/></svg>`);
}
const both = async (one: (way: Way) => Promise<string>): Promise<Pair> => { const [day, night] = await Promise.all([one('day'), one('night')]); return { day, night }; };

/** Whoever an email is for sees the same titles as others in the home, so what was cut a moment ago is used again. The oldest goes first. */
const cut = new Map<string, Promise<unknown>>();
function once<T>(key: string, make: () => Promise<T | undefined>): Promise<T | undefined> {
  const had = cut.get(key) as Promise<T | undefined> | undefined;
  if (had) { cut.delete(key); cut.set(key, had); return had; }
  // One that couldn't be had right now is asked for again the next time.
  const made = make().catch(() => undefined).then((it) => { if (it === undefined) cut.delete(key); return it; });
  cut.set(key, made);
  for (const old of cut.keys()) { if (cut.size <= KEPT) break; cut.delete(old); }
  return made;
}

/** Everything one account can see. A picture that isn't there is left out, and the email is made without it. */
export function artFor(userId: string) {
  const load = (address: string | null | undefined) => once(`raw ${address}`, async () => {
    const source = address ? artworkSource(address) : undefined;
    if (!source) return undefined;
    const answer = await source.load({ id: userId, restricted: false }, sizedArtwork(address!, 'card') ?? address!, AbortSignal.timeout(WAIT_MS));
    return answer.status === 200 ? Buffer.from(await answer.arrayBuffer()) : undefined;
  });
  const from = async (address: string | null | undefined) => { const bytes = await load(address); return bytes && sharp(bytes, { limitInputPixels: PIXELS }).rotate(); };
  const still = (shape: string, address: (item: Pictured) => string | null | undefined, [width, height]: readonly [number, number]) => async (item: Pictured): Promise<Picture | undefined> => {
    const content = address(item) ? await once(`${shape} ${address(item)}`, async () => { const picture = await from(address(item)); return picture && save(picture.resize(width, height, { fit: 'cover' })); }) : undefined;
    return content === undefined ? undefined : { cid: `${shape}-${item.id}`, content };
  };
  return {
    row: still('row', ({ poster }) => poster, ROW), poster: still('poster', ({ poster }) => poster, POSTER), wide: still('wide', ({ backdrop }) => backdrop, WIDE),
    /** At the top of the card, from edge to edge. */
    top: async ({ backdrop }: Pictured) => backdrop ? once(`top ${backdrop}`, async () => {
      const picture = await from(backdrop);
      if (!picture) return undefined;
      const flat = await picture.resize(...TOP, { fit: 'cover' }).toBuffer();
      return both((way) => save(sharp(flat).composite([{ input: fade(way, 0.5) }])));
    }) : undefined,
    /** On a ticket: only its colours, light or dark enough to read on. by hand: the shares are the ones of Coast's own ticket */
    ticket: async ({ backdrop, poster }: Pictured) => backdrop || poster ? once(`ticket ${backdrop ?? poster}`, async () => {
      const picture = await from(backdrop ?? poster), [width, height] = TICKET;
      if (!picture) return undefined;
      const soft = await picture.resize(width, height, { fit: 'cover' }).blur(32).modulate({ saturation: 1.8 }).png().toBuffer();
      return both((way) => { const [over, alpha] = way === 'day' ? [255, 0.62] : [38, 0.6]; return save(sharp(soft).composite([{ input: { create: { width, height, channels: 4, background: { r: over, g: over, b: over, alpha } } } }])); });
    }) : undefined,
    /** Many posters on a leaning wall, for an email about all of them. Fewer than four would only repeat. */
    async wall(items: Pictured[]) {
      const [wide, high, apart, columns, lines] = [190, 285, 20, 7, 5], corner = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${high}"><rect width="100%" height="100%" rx="20"/></svg>`);
      const all = (await Promise.all(items.slice(0, columns * lines).map(async ({ poster }) => (await from(poster).catch(() => undefined))?.resize(wide, high, { fit: 'cover' }).composite([{ input: corner, blend: 'dest-in' }]).png().toBuffer().catch(() => undefined)))).filter((one) => one !== undefined);
      if (all.length < 4) return undefined;
      const spots = Array.from({ length: columns * lines }, (_, i) => { const column = i % columns, line = Math.floor(i / columns); return { input: all[(column * lines + line) % all.length]!, left: column * (wide + apart), top: line * (high + apart) + (column % 2 ? 0 : 110) }; });
      const flat = await sharp({ create: { width: columns * (wide + apart), height: lines * (high + apart) + 110, channels: 3, background: '#000' } }).composite(spots).png().toBuffer();
      const leaning = await sharp(flat).rotate(10.8, { background: '#000' }).png().toBuffer(), size = await sharp(leaning).metadata(), [width, height] = TOP;
      const middle = await sharp(leaning).extract({ left: Math.round((size.width - width) / 2), top: Math.round((size.height - height) / 2), width, height }).png().toBuffer();
      return both((way) => save(sharp(middle).composite([{ input: fade(way, 0.4) }])));
    },
  };
}
export type Art = ReturnType<typeof artFor>;
