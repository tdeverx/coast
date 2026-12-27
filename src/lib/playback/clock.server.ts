import { laterPiece, leadAfter, pieceTiming } from './timing';

/**
 * What each player was given last, so that the next piece follows it whichever transcode it comes from: someone's own, one
 * that Jellyfin ended during a pause and began again further in, or the one their party shares.
 */
type Given = { last: number; lead: number };
type Stream = { at: number; pieces: Map<number, Given> };
const maximumBytes = 64 * 1024 * 1024, idleMs = 24 * 60 * 60_000, streamsKept = 1000, piecesKept = 200;
// Coast is one process. Module reloads in development must find the same streams.
const store = Symbol.for('coast.playback.clock');
const holder = globalThis as typeof globalThis & { [store]?: Map<string, Stream> };
const streams = holder[store] ??= new Map<string, Stream>();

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
/** The piece as the player can put it behind the last one. One that is `shared` must have a clock to go by. */
export async function inTime(sessionId: string, number: number, response: Response, shared = false) {
  // Some players ask for "everything from the first byte", which is answered as a part that is the whole.
  const [, end, size] = /^bytes 0-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') ?? '') ?? [];
  const whole = response.status === 200 || response.status === 206 && size !== undefined && Number(end) + 1 === Number(size);
  if (!whole || Number(response.headers.get('content-length') ?? 0) > maximumBytes) {
    if (!shared) return response;
    await response.body?.cancel();
    throw new Error('The shared transcode has no such piece.');
  }
  // To its end before it goes on, so a slow line never holds up the transcode.
  const bytes = new Uint8Array(await response.arrayBuffer()), timing = pieceTiming(bytes);
  if (shared && !timing) throw new Error('This piece has no clock to go by.');
  if (!timing) return new Response(bytes, { status: response.status, headers: response.headers });
  const pieces = given(sessionId), lead = leadAfter(pieces.get(number - 1), timing);
  pieces.delete(number); pieces.set(number, { last: timing.last + lead, lead });
  if (pieces.size > piecesKept) pieces.delete(pieces.keys().next().value!);
  return new Response(lead ? laterPiece(bytes, lead) : bytes, { status: response.status, headers: response.headers });
}
