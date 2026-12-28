// Where the page of a title gets what it says. Everyone who is signed in asks Coast for it. A shared link hands the page its own,
// with only what that link gives away, and the page then neither asks for nor offers anything else.
import { api } from '#lib/ui/client.js';
import type { MediaInsights } from '#lib/media/details.js';
import type { MediaView } from '#lib/ui/types.js';
import type { Part } from 'coastal';
import { clipsOf, cropOf, type Clip } from '../card/trailers';
import type { Act } from '../page/sheet';
import type { Detail } from './pages';
import type { Scene } from './scenes';

export type Source = {
  /** Someone who came by a link. The title stays the one it is, nothing leads to another page, and there is no menu, no friend and no star. */
  visits?: boolean;
  /** A few words beside its buttons, in place of where you are in it. */
  readonly note?: string;
  /** What can be done with it, for someone who came by a link. */
  readonly main?: Act[];
  /** `reading`: it is not something to watch. */
  read: (id: string, signal: AbortSignal) => Promise<Detail | { reading: { kind: string } }>;
  episodes: (id: string, signal: AbortSignal) => Promise<MediaView[]>;
  scenes: (id: string, signal: AbortSignal) => Promise<Scene[]>;
  insights: (id: string, source: 'tmdb' | 'trakt', signal: AbortSignal) => Promise<MediaInsights | null>;
  clips: (id: string) => Promise<Clip[]>;
  crop: (clip: Clip) => Promise<Part | undefined>;
};
export const coast: Source = {
  read: (id, signal) => api(`media/${id}`, undefined, 'GET', { signal }),
  episodes: (id, signal) => api<{ episodes: MediaView[] }>(`media/${id}/episodes`, undefined, 'GET', { signal }).then(({ episodes }) => episodes),
  scenes: (id, signal) => api<{ scenes: Scene[] }>(`media/${id}/scenes`, undefined, 'GET', { signal }).then(({ scenes }) => scenes),
  insights: (id, source, signal) => api(`media/${id}/insights?source=${source}`, undefined, 'GET', { signal }),
  clips: clipsOf, crop: cropOf,
};
