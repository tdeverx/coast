// What the pages about requests get from the server: your own list, the ones that wait for an answer, and all there is to ask for of a title.
import type { MediaView } from '#lib/ui/types.js';

export type RequestPerson = { id: string; name: string; avatar: string | null };
export type RequestEntry = {
  id: string;
  item: MediaView;
  state: 'pending' | 'approved' | 'processing' | 'available' | 'declined' | 'cancelled' | 'failed';
  /** As they will be, when a change is still on its way to Seerr. */
  seasons: number[];
  is4k: boolean;
  asked: string;
  /** Who answered in Coast. An answer given in Seerr has only its time. */
  answer?: { at: string; by?: string; reason?: string };
  ready?: string;
  /** Coast keeps it for now: an automation waits for something. */
  held?: string;
  /** New seasons are asked for by themselves. */
  follows: boolean;
  /** Seerr has it, so it can be followed there. */
  sent: boolean;
  /** Whoever asked. Only for whoever answers. */
  person?: RequestPerson;
};
/** How far a download is. */
export type RequestMoves = { done: number; ends?: string };
export type RequestAbout = {
  item: MediaView;
  seasons: { number: number; item?: MediaView; episodes?: number; airs?: string; /** Someone you may know of asked for it. */ by?: RequestPerson }[];
  collection?: { id: string; title: string; items: MediaView[] };
  follows: boolean;
};
export type RequestsWaiting = { may: boolean; /** Why nothing can be answered from here, if it can't. */ why?: string; people: { person: RequestPerson; watched: number; of: number; /** Whether they asked for anything else, ever. */ before: boolean; requests: RequestEntry[] }[] };
/** In bytes, and only what Coast can know. */
export type RequestRoom = { /** For each season, or for all of a movie. */ each?: Record<string, number>; free?: number };

/** What is still coming of what was asked for, as part of all of it. A season pack stands in the queue once per episode, so each counts by how much of it is there. */
export function movesOf(downloads: readonly { size: number; sizeLeft: number; estimatedCompletionTime?: string | null; episode?: { seasonNumber?: number } | null }[], seasons: readonly number[], has = 0): RequestMoves | undefined {
  const mine = downloads.filter(({ size, episode }) => size > 0 && (!seasons.length || episode?.seasonNumber === undefined || seasons.includes(episode.seasonNumber)));
  if (!mine.length) return;
  const here = mine.reduce((sum, { size, sizeLeft }) => sum + Math.min(1, Math.max(0, 1 - sizeLeft / size)), 0), before = seasons.length ? has : 0;
  const ends = mine.map(({ estimatedCompletionTime }) => Date.parse(estimatedCompletionTime ?? '')).filter(Number.isFinite);
  return { done: Math.min(1, (here + before) / (mine.length + before)), ...(ends.length === mine.length ? { ends: new Date(Math.max(...ends)).toISOString() } : {}) };
}
