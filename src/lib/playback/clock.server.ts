import { laterPiece, leadAfter, pieceTiming } from './timing';

/**
 * What each player was given last, so that the next piece follows it whichever transcode it comes from: someone's own, one
 * that Jellyfin ended during a pause and began again further in, or the one their party shares.
 */
type Given = { last: number | null; lead: number; path: string; size: number };
type Stream = { at: number; pieces: Map<number, Given> };
const maximumBytes = 64 * 1024 * 1024, idleMs = 24 * 60 * 60_000, streamsKept = 1000, piecesKept = 200;
// Coast is one process. Module reloads in development must find the same streams.
const store = Symbol.for('coast.playback.clock');
const holder = globalThis as typeof globalThis & { [store]?: Map<string, Stream> };
const streams = holder[store] ??= new Map<string, Stream>();

/** Coast just made this stream, so its player holds nothing yet, and any transcode will do for the first piece. */
export function newStream(sessionId: string) { given(sessionId); }
export function knowsStream(sessionId: string) { return streams.has(sessionId); }
function given(sessionId: string) {
  const stream = streams.get(sessionId) ?? { at: 0, pieces: new Map<number, Given>() };
  stream.at = Date.now();
  // The one read last stands last, so the oldest are first.
  streams.delete(sessionId); streams.set(sessionId, stream);
  for (const [id, { at }] of streams) {
    if (streams.size <= streamsKept && Date.now() - at < idleMs) break;
    streams.delete(id);
  }
  return stream.pieces;
}
/** The bytes a player asks for, when it doesn't want the whole piece from its first one. */
function part(range: string | null | undefined, size: number) {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range ?? '') ?? [];
  if (from === undefined || !from && !to) return null;
  return from ? { from: Number(from), to: to ? Math.min(Number(to), size - 1) : size - 1 } : { from: Math.max(0, size - Number(to)), to: size - 1 };
}
export type Asked = {
  /** The stream of this one player. */
  sessionId: string;
  number: number;
  range?: string | null;
  read: (path: string, signal: AbortSignal, range?: string | null) => Promise<Response>;
};
/** The piece as the player can put it behind the last one. One that is `shared` must have a clock to go by. */
export async function inTime(asked: Asked, path: string, signal: AbortSignal, shared = false) {
  const whole = await wholeOf(asked, path, signal);
  if (!whole && shared) throw new Error('The shared transcode has no such piece.');
  if (!whole) return asked.read(path, signal, asked.range);
  if (!whole.bytes) return whole.response;
  const timing = pieceTiming(whole.bytes);
  if (shared && !timing) throw new Error('This piece has no clock to go by.');
  const pieces = given(asked.sessionId), lead = timing ? leadAfter(pieces.get(asked.number - 1), timing) : 0;
  pieces.delete(asked.number); pieces.set(asked.number, { last: timing && timing.last + lead, lead, path, size: whole.bytes.length });
  if (pieces.size > piecesKept) pieces.delete(pieces.keys().next().value!);
  return cut(asked, whole.response, whole.bytes, lead);
}
/**
 * The rest of a piece a player has the beginning of. Chrome asks for that when its line was cut. It must be the same piece to
 * the byte: another transcode of it has another length, and one with another clock doesn't fit either.
 */
export async function restOf(asked: Asked, signal: AbortSignal) {
  const before = streams.get(asked.sessionId)?.pieces.get(asked.number);
  if (!before || !part(asked.range, before.size)?.from) return null;
  const whole = await wholeOf(asked, before.path, signal);
  if (whole?.bytes?.length === before.size) return cut(asked, whole.response, whole.bytes, before.lead);
  if (whole && !whole.bytes) await whole.response.body?.cancel();
  return new Response(null, { status: 410 });
}
/** Read to its end before it goes on, so a slow line never holds up the transcode. Nothing when it is too large for that. */
async function wholeOf({ read }: Asked, path: string, signal: AbortSignal): Promise<{ response: Response; bytes?: Uint8Array<ArrayBuffer> } | null> {
  const response = await read(path, signal);
  if (response.status !== 200) return { response };
  if (Number(response.headers.get('content-length') ?? 0) > maximumBytes) { await response.body?.cancel(); return null; }
  return { response, bytes: new Uint8Array(await response.arrayBuffer()) };
}
function cut({ range }: Asked, response: Response, bytes: Uint8Array<ArrayBuffer>, lead: number) {
  const headers = new Headers(response.headers), piece = lead ? laterPiece(bytes, lead) : bytes, size = piece.length, wanted = part(range, size);
  headers.set('Accept-Ranges', 'bytes');
  if (!wanted) { headers.set('Content-Length', String(size)); return new Response(piece, { headers }); }
  if (wanted.from > wanted.to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  headers.set('Content-Range', `bytes ${wanted.from}-${wanted.to}/${size}`);
  headers.set('Content-Length', String(wanted.to - wanted.from + 1));
  return new Response(piece.subarray(wanted.from, wanted.to + 1), { status: 206, headers });
}
