// What the award studio asks of whoever has the pictures: TMDB in Coast, made-up titles where it is only tried.
import type { Art } from '../../../renderers/awards/index.js';
import type { Kind, Sample, Title } from '#lib/awards/artwork.js';

export type { Kind, Sample, Title };
export type Slot = 'logo' | 'scene';
export type Picture = { id: string; label: string; /** Small, for a line. */ url: string };
export interface Artwork {
  readonly sample: Sample | undefined;
  readonly gallery: Record<Kind, Picture[]> | undefined;
  /** The picture of the scene, large enough to stand on. */
  readonly wide: string | undefined;
  /** Its title is known, and someone has to say which pictures. */
  readonly asks: boolean;
  readonly notice: string;
  readonly busy: boolean;
  query: string;
  /** What a search came to. */
  readonly found: Title[];
  /** Titles that are always there. */
  readonly ready: Title[];
  chosen(slot: Slot): string | undefined;
  start(): void;
  preview(id: string): void;
  choose(id: string): void;
  search(): void;
  shuffle(): void;
  pick(kind: Kind, id: string, slot: Slot): void;
  own(file: File | undefined, slot: Slot): void;
  read(kind: Kind, id: string): Promise<Art>;
  stop(): void;
}

/** Anything drawn on a canvas, small enough for a line. */
export function small(source: HTMLCanvasElement): string {
  // by hand: twice as sharp as the picture in a line
  const canvas = document.createElement('canvas'), size = 96;
  canvas.width = canvas.height = size;
  canvas.getContext('2d')!.drawImage(source, 0, 0, size, size);
  return canvas.toDataURL();
}
/** Only the picture itself, without the see-through room round it. */
export function cropped({ frame, widthFraction, heightFraction }: Art): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), wide = frame.width * widthFraction, high = frame.height * heightFraction;
  canvas.width = Math.round(wide);
  canvas.height = Math.round(high);
  canvas.getContext('2d')!.drawImage(frame, (frame.width - wide) / 2, (frame.height - high) / 2, wide, high, 0, 0, canvas.width, canvas.height);
  return canvas;
}
