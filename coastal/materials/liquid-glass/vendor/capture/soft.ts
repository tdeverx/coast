/**
 * Coast: `filter: blur()`, which upstream leaves out. Glass over something blurred showed it sharp.
 *
 * A picture is drawn small and blurred there by hand, so it is the same in every browser (a 2D canvas in Safari has no
 * `filter`), costs next to nothing for a wide blur, and the card stretches it back. Words are drawn as a shadow of
 * themselves, and so is a box. Everything is blurred on its own: under a blurred parent that is what the page shows too,
 * but for where two of its children touch.
 */
import type { Rect } from "../protocol";
import { snapshot } from "./snapshot";

/** Less than this, in px, is not told apart through glass. */
const LEAST = 1;
/** Cells of nothing round a blurred picture, where it runs out. Three times the blur is all of it. */
const ROOM = 3;
/** The pixels of these are read right after they are drawn. Kept away from the graphics card, as reading them back from there holds the page up each time. */
export const READ = { willReadFrequently: true } as const;

/**
 * How far something is blurred, in px on the page, with what its parents add. In steps, so that a blur on its way needs a
 * few pictures and not one for each frame: coarse for a small one, and fine for a large one, which tends to stay.
 */
export function blurOf(filter: string, zoom: number, around = 0): number {
  let sum = around * around;
  if (filter !== "none") for (const [, px] of filter.matchAll(/blur\(([\d.e+-]+)px\)/g)) sum += (Number(px) * zoom) ** 2;
  const blur = Math.sqrt(sum);
  if (!(blur >= LEAST)) return 0;
  const steps = blur < 8 ? 2 : 8;
  return 2 ** (Math.round(Math.log2(blur) * steps) / steps);
}

/** How much of its colour something loses, from 0 to 1, with what its parents take off. */
export function greyOf(filter: string, around = 0): number {
  let left = 1 - around;
  if (filter !== "none") for (const [, much, percent] of filter.matchAll(/grayscale\(([\d.e+-]+)(%?)\)/g)) left *= 1 - Math.min(1, Number(much) / (percent ? 100 : 1));
  return 1 - left;
}

/** The grid a blurred picture is drawn on: how many cells it fills, and where the whole of it goes, with the room it runs out into. */
export function gridOf(rect: Rect, blur: number): { columns: number; rows: number; width: number; height: number; rect: Rect } {
  const columns = Math.max(1, Math.ceil(rect.width / blur)), rows = Math.max(1, Math.ceil(rect.height / blur));
  const across = rect.width / columns, down = rect.height / rows;
  return {
    columns, rows, width: columns + 2 * ROOM, height: rows + 2 * ROOM,
    rect: { x: rect.x - ROOM * across, y: rect.y - ROOM * down, width: rect.width + 2 * ROOM * across, height: rect.height + 2 * ROOM * down },
  };
}

/** One blur over straight pixels, a cell wide in all with what drawing it small and stretching it back adds. Weighed by how much there is of each, so what is empty has no colour. */
export function spread(pixels: Uint8ClampedArray, width: number, height: number): void {
  // Drawing small and stretching back is a quarter of it already.
  const weights = [0, 1, 2, 3].map((far) => Math.exp((-far * far) / (2 * 0.75))), whole = weights.reduce((sum, one, far) => sum + (far ? 2 : 1) * one, 0);
  let from = new Float32Array(pixels.length), to = new Float32Array(pixels.length);
  for (let i = 0; i < pixels.length; i += 4) {
    const much = pixels[i + 3]! / 255;
    for (let part = 0; part < 3; part += 1) from[i + part] = pixels[i + part]! * much;
    from[i + 3] = pixels[i + 3]!;
  }
  for (const [step, along, lines, line] of [[4, width, height, width * 4], [width * 4, height, width, 4]] as const) {
    to.fill(0);
    for (let l = 0; l < lines; l += 1) for (let at = 0; at < along; at += 1) for (let far = -3; far <= 3; far += 1) {
      if (at + far < 0 || at + far >= along) continue;
      const weight = weights[Math.abs(far)]! / whole, here = l * line + at * step, there = here + far * step;
      for (let part = 0; part < 4; part += 1) to[here + part]! += from[there + part]! * weight;
    }
    [from, to] = [to, from];
  }
  for (let i = 0; i < pixels.length; i += 4) {
    const much = from[i + 3]! / 255;
    for (let part = 0; part < 3; part += 1) pixels[i + part] = much ? from[i + part]! / much : 0;
    pixels[i + 3] = from[i + 3]!;
  }
}

/** The last few things that were made, by what they were made of. */
export class Kept<Key, One> {
  private readonly all = new Map<Key, One>();
  constructor(private readonly most: number) {}

  /** What is there and will do, or else a new one in its place. */
  get(key: Key, make: () => One, does: (one: One) => boolean = () => true): One {
    const last = this.all.get(key), one = last !== undefined && does(last) ? last : make();
    this.all.delete(key);
    this.all.set(key, one);
    if (this.all.size > this.most) this.all.delete(this.all.keys().next().value!);
    return one;
  }
}

/** How long the longer side of a small copy is at least, in px. */
const SMALL = 256;
const copies = new Kept<string, { canvas: OffscreenCanvas; side: number }>(48);

/** How long the longer side of a small copy is, for a picture of which a cell may not be wider than `cell`. Two for each cell, and as large as the picture at most. */
export function sideOf(longer: number, cell: number): number {
  return Math.min(longer, Math.max(SMALL, 2 ** Math.ceil(Math.log2((2 * longer) / cell))));
}

/**
 * A picture as small as its blur allows, and the same part of that. A blur on its way takes a picture several times, and
 * each time all of it was read and made smaller again: from here that is done once.
 */
export function smaller(picture: CanvasImageSource, name: string, natural: { width: number; height: number }, source: Rect, columns: number, rows: number): { picture: CanvasImageSource; source: Rect } {
  const longer = Math.max(natural.width, natural.height), side = sideOf(longer, Math.min(source.width / columns, source.height / rows));
  if (!(side < longer)) return { picture, source };
  let canvas: OffscreenCanvas;
  try {
    ({ canvas } = copies.get(name, () => {
      const made = new OffscreenCanvas(Math.max(1, Math.round((natural.width * side) / longer)), Math.max(1, Math.round((natural.height * side) / longer))), context = made.getContext("2d", READ)!;
      context.imageSmoothingQuality = "high";
      context.drawImage(picture, 0, 0, made.width, made.height);
      return { canvas: made, side };
    }, (one) => one.side >= side));
  } catch {
    return { picture, source };
  }
  const across = canvas.width / natural.width, down = canvas.height / natural.height;
  return { picture: canvas, source: { x: source.x * across, y: source.y * down, width: source.width * across, height: source.height * down } };
}

/** The part `source` of a picture on its grid, blurred. Null where its pixels may not be read. */
export function soften(picture: CanvasImageSource, source: Rect, grid: { columns: number; rows: number; width: number; height: number }): ImageBitmap | null {
  try {
    // By way of one four times as fine, as not every browser looks at all of a picture it draws this much smaller.
    const fine = new OffscreenCanvas(grid.columns * 4, grid.rows * 4), first = fine.getContext("2d", READ);
    const canvas = new OffscreenCanvas(grid.width, grid.height), context = canvas.getContext("2d", READ);
    if (!first || !context) return null;
    first.imageSmoothingQuality = context.imageSmoothingQuality = "high";
    first.drawImage(picture, source.x, source.y, source.width, source.height, 0, 0, fine.width, fine.height);
    context.drawImage(fine, ROOM, ROOM, grid.columns, grid.rows);
    const image = context.getImageData(0, 0, grid.width, grid.height);
    spread(image.data, grid.width, grid.height);
    context.putImageData(image, 0, 0);
    return snapshot(canvas);
  } catch {
    return null;
  }
}
