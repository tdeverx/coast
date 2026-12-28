// Where the trailer of a title is. Only one that stands in the library has any, and Coast asks its server for it, so it is only asked for once someone wants to see it.
import { api } from '#lib/ui/client.js';
import type { Part } from 'coastal';
import type { VideoCrop } from '#lib/playback/crop.js';
import { empty } from '../page/kept';
import { partOf, type Film } from './film';

/** An address is good for a day. */
const good = 12 * 3600_000;
const known = new Map<string, { at: number; film: Promise<Film | undefined> }>();

/** `undefined`: it has none. What could not be asked is asked again the next time. */
export function trailerOf(id: string): Promise<Film | undefined> {
  const before = known.get(id);
  if (before && Date.now() - before.at < good) return before.film;
  const film = api<{ url: string | null; crop?: VideoCrop | null }>(`media/${id}/trailer`, undefined, 'GET').then(({ url, crop }) => (url ? { src: url, part: partOf(crop) } : undefined));
  known.set(id, { at: Date.now(), film });
  film.catch(() => { if (known.get(id)?.film === film) known.delete(id); });
  return film;
}
/** One that did not play is looked up anew. */
export const forget = (id: string) => void known.delete(id);
/** Someone else is here now, and may be allowed something else. */
export const forgetAll = () => { known.clear(); rows.clear(); crops.clear(); empty(); };

/** One of the trailers that lie beside a title. */
export type Clip = { id: string; name: string; url: string; picture: string; crop: string };
const rows = new Map<string, { at: number; clips: Promise<Clip[]> }>(), crops = new Map<string, Promise<Part | undefined>>();
/** All of them, for the page of a title. */
export function clipsOf(id: string): Promise<Clip[]> {
  const before = rows.get(id);
  if (before && Date.now() - before.at < good) return before.clips;
  const clips = api<{ trailers: Clip[] }>(`media/${id}/trailers`, undefined, 'GET').then(({ trailers }) => trailers);
  rows.set(id, { at: Date.now(), clips });
  clips.catch(() => { if (rows.get(id)?.clips === clips) rows.delete(id); });
  return clips;
}
/** Which part of one is film. Its server may have to look at it first, so it is only asked for one that someone goes to. One that can't be told plays as it is. */
export function cropOf({ id, crop }: Pick<Clip, 'id' | 'crop'>): Promise<Part | undefined> {
  const before = crops.get(id);
  if (before) return before;
  const part = api<{ crop: VideoCrop | null }>(crop.replace(/^\/api\/v1\//, ''), undefined, 'GET').then((answer) => partOf(answer.crop), () => { crops.delete(id); return undefined; });
  crops.set(id, part);
  return part;
}
