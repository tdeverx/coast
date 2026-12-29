// The pictures of the made-up titles, each read the way the awards want it, with the depth the lab's own model saw in it.
// The model is a download of its own, so its answers are kept here and nobody waits for it. A picture someone brings has none, and then its light and dark make the relief, as in the lab without the model.
import { decodeArtwork, prepare, type Art } from '../../renderers/awards/index.js';
import list from './titles.json';

export type Slot = 'logo' | 'scene';
export type Kind = 'logos' | 'backdrops' | 'posters';
export type Named = (typeof list)[number];
export type Picture = { id: string; label: string; url: string };

const urls = (all: Record<string, unknown>) => all as Record<string, string>;
const wides = urls(import.meta.glob('../for-you/art/*-wide.webp', { eager: true, query: '?url', import: 'default' }));
const talls = urls(import.meta.glob('../for-you/art/*-tall.webp', { eager: true, query: '?url', import: 'default' }));
const logos = urls(import.meta.glob('./logos/*.png', { eager: true, query: '?url', import: 'default' }));
const depths = urls(import.meta.glob('./depth/*.webp', { eager: true, query: '?url', import: 'default' }));
export const titles = list;

const wide = (art: string) => wides[`../for-you/art/${art}-wide.webp`]!, tall = (art: string) => talls[`../for-you/art/${art}-tall.webp`]!;
/** What there is to pick from for one title. */
export const galleryOf = ({ art }: Named): Record<Kind, Picture[]> => ({
  logos: [{ id: `${art}-colour`, label: 'In colour', url: logos[`./logos/${art}-colour.png`]! }, { id: `${art}-plain`, label: 'Plain', url: logos[`./logos/${art}-plain.png`]! }],
  backdrops: [{ id: `${art}-wide`, label: 'Backdrop', url: wide(art) }, { id: `${art}-close`, label: 'Close up', url: tall(art) }],
  posters: [{ id: `${art}-tall`, label: 'Poster', url: tall(art) }],
});

const blobOf = async (url: string) => {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error('Could not load the selected image.');
  return answer.blob();
};
const drawn = (image: ImageBitmap, top = 0, high = image.height) => {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = high;
  canvas.getContext('2d')!.drawImage(image, 0, top, image.width, high, 0, 0, image.width, high);
  return canvas;
};
/** The depth kept whole, with the picture's own outline cut out of it, as the lab does. */
const cut = (depth: ImageBitmap, frame: HTMLCanvasElement) => {
  const canvas = drawn(depth), context = canvas.getContext('2d')!;
  context.globalCompositeOperation = 'destination-in';
  context.drawImage(frame, 0, 0, canvas.width, canvas.height);
  return canvas;
};
const read = new Map<string, Promise<Art>>();
/** Read once, however often it is picked. */
export function load({ id, url }: Picture): Promise<Art> {
  const before = read.get(id);
  if (before) return before;
  const art = (async () => {
    const seen = depths[`./depth/${id}.webp`], [picture, depth] = await Promise.all([blobOf(url), seen ? blobOf(seen).then((depth) => createImageBitmap(depth, { colorSpaceConversion: 'none' })) : undefined]);
    // The close up is a wide strip out of the poster.
    let own: Art;
    if (id.endsWith('-close')) { const whole = await createImageBitmap(picture); own = prepare(drawn(whole, Math.round(whole.height * 0.3), Math.round((whole.width * 9) / 16))); }
    else own = await decodeArtwork(picture);
    if (depth) own.depthFrame = cut(depth, own.frame);
    return own;
  })();
  read.set(id, art);
  art.catch(() => read.delete(id));
  return art;
}
/** One of their own. */
export const bring = (file: File) => decodeArtwork(file);
/** Anything drawn on a canvas, small enough for a line. */
export function small(source: HTMLCanvasElement) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  canvas.getContext('2d')!.drawImage(source, 0, 0, 96, 96);
  return canvas.toDataURL();
}
/** Only the picture itself, without the see-through room round it. */
export function cropped({ frame, widthFraction, heightFraction }: Art) {
  const canvas = document.createElement('canvas'), wide = frame.width * widthFraction, high = frame.height * heightFraction;
  canvas.width = Math.round(wide);
  canvas.height = Math.round(high);
  canvas.getContext('2d')!.drawImage(frame, (frame.width - wide) / 2, (frame.height - high) / 2, wide, high, 0, 0, canvas.width, canvas.height);
  return canvas;
}
