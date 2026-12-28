/**
 * Coast: what this page holds on the graphics card, and why glass stopped. A browser takes the card from a page that has
 * too much of it, and says neither that nor how much that was, so it is counted here for whoever writes it down.
 */
type Card = WebGLRenderingContext | WebGL2RenderingContext;

/** Every canvas that has a graphics card of its own, with the pictures on it and how many bytes each takes. */
const cards = new Map<Card, Map<WebGLTexture, number>>();

/** Say so for every canvas that gets one, and `closeCard` once it is let go of. A browser lets a page have about sixteen. */
export const openCard = (gl: Card): void => void cards.set(gl, new Map());
export const closeCard = (gl: Card): void => void cards.delete(gl);
/** A picture on a card, four bytes for each pixel. */
export const holdTexture = (gl: Card, texture: WebGLTexture, width: number, height: number): void => void cards.get(gl)?.set(texture, width * height * 4);
export const dropTexture = (gl: Card, texture: WebGLTexture): void => void cards.get(gl)?.delete(texture);
/** After it was taken away nothing is on it any more. */
export const emptyCard = (gl: Card): void => cards.get(gl)?.clear();

export function cardsHeld(): { cards: number; bytes: number } {
  let bytes = 0;
  for (const textures of cards.values()) for (const size of textures.values()) bytes += size;
  return { cards: cards.size, bytes };
}

export interface GlassStop {
  /** `taken`: the browser took the card away. `refused`: it gives none. `broken`: something went wrong while drawing. */
  readonly why: "taken" | "refused" | "broken";
  /** How many canvases had a card then, and how much was on them. */
  readonly cards: number;
  readonly bytes: number;
  /** How long glass had been there, in ms. 0: it never was. */
  readonly stood: number;
  /** What went wrong, if something did. Its message may say what is on the page. */
  readonly cause?: unknown;
}
const listeners = new Set<(stop: GlassStop) => void>();
/** Hears each time glass stops. Gives back how to stop hearing. */
export function onGlassStop(listener: (stop: GlassStop) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export function tellStop(stop: GlassStop): void {
  for (const listener of listeners) {
    try { listener(stop); } catch (thrown) { console.warn(thrown); }
  }
}
