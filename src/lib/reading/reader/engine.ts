import type { ReadingFormat, ReadingKind, ReadingLocation } from '../model';
import type { Found } from '../pages/book';
import type { ReadingLook } from '../look';
import type { ReaderProgress } from './load';
import type { Room } from './physical/model';
/** What is said about the book while it is open, and what someone can do with it besides turning a page. Pages count from 1. */
export type ReaderPages = {
  readonly total: number;
  /** Its parts, and the page each starts on. */
  readonly chapters: { at: number; title: string; level: number }[];
  /** Goes there as a hand that lets a bunch of pages go. */
  go(page: number): void;
  /** One page, small. */
  still(page: number, wide: number, signal: AbortSignal): Promise<HTMLCanvasElement>;
  /** Its outside, small. */
  cover(wide: number): Promise<HTMLCanvasElement>;
  /** For a book whose words Coast sets itself. */
  text?: {
    find(query: string): (Found & { title: string })[];
    /** Goes to words that were found and marks them on the page. Without any, the mark goes. */
    show(found?: Found): void;
    set(look: ReadingLook): Promise<void>;
  };
};
export type ReaderNow = { page: number; opened: boolean; busy: boolean };
export type ReaderEngine = {
  previous(): Promise<void>;
  next(): Promise<void>;
  go(location: ReadingLocation): Promise<void>;
  leave?(to?: () => DOMRect | undefined): Promise<void>;
  canTurn?(direction: 'previous' | 'next'): boolean;
  setRoom?(room: Room): void;
  pages?: ReaderPages;
  destroy(): void;
};
export type ReaderOptions = {
  host: HTMLElement;
  source: File | string;
  manifest?: string;
  format: ReadingFormat;
  kind?: ReadingKind;
  location: ReadingLocation | null;
  signal: AbortSignal;
  changed: (location: ReadingLocation) => void;
  controlled?: () => boolean;
  failed?: (cause: unknown) => void;
  dismiss?: () => void;
  progress?: (progress: ReaderProgress) => void;
  sanitizeOddPages?: boolean;
  /** How a book is set whose words Coast sets itself. */
  look?: ReadingLook;
  /** What stands round it. With it, glass over the book can look at it again once it rests, and a book opens by itself where someone was. */
  room?: Room;
  /** One page at a time, for a screen that has no room for two. */
  single?: boolean;
  /** Where on the page the book comes from. */
  from?: DOMRect;
  /** Hears every page and every rest. */
  now?: (now: ReaderNow) => void;
};
export async function createReader(options: ReaderOptions): Promise<ReaderEngine> {
  options.signal.throwIfAborted();
  return (await import('./physical-reader')).physicalReader(options);
}
