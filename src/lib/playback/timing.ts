/**
 * The clock inside an MPEG-TS piece. Jellyfin's encoder starts one that begins with the film a little later than one that
 * begins further in, because sound needs a moment of silence first and nothing may come before zero. A player that reads on
 * from the one into the other would go back in time, and Chrome stops for good there.
 */
const packet = 188, wrap = 2 ** 33;
/** More than a quarter of a second is another place in the film and not the encoder's lead. */
const furthest = 90_000 / 4;
/** When the first and the last picture are decoded, in 90,000ths of a second, and how far apart pictures are. */
export type Timing = { first: number; last: number; frame: number };

const stamp = (bytes: Uint8Array, at: number) => (bytes[at] >> 1 & 7) * 2 ** 30 + (bytes[at + 1] << 22 | (bytes[at + 2] >> 1) << 15 | bytes[at + 3] << 7 | bytes[at + 4] >> 1);
function restamp(bytes: Uint8Array, at: number, by: number) {
  const value = (stamp(bytes, at) + by) % wrap, low = value % 2 ** 30;
  bytes[at] = bytes[at] & 0xf1 | Math.floor(value / 2 ** 30) << 1;
  bytes[at + 1] = low >> 22;
  bytes[at + 2] = (low >> 15 & 0x7f) << 1 | 1;
  bytes[at + 3] = low >> 7;
  bytes[at + 4] = (low & 0x7f) << 1 | 1;
}
/** Calls back with where the clock reference and the stamps of every picture and sound stand. False when this is no MPEG-TS. */
function walk(bytes: Uint8Array, reference: ((at: number) => void) | null, stamps: (stream: number, at: number, both: boolean) => void) {
  if (!bytes.length || bytes.length % packet) return false;
  for (let start = 0; start < bytes.length; start += packet) {
    if (bytes[start] !== 0x47) return false;
    const control = bytes[start + 3] >> 4 & 3;
    let at = start + 4;
    if (control & 2) {
      if (bytes[at] >= 7 && bytes[at + 1] & 0x10) reference?.(at + 2);
      at += bytes[at] + 1;
    }
    if (!(control & 1) || !(bytes[start + 1] & 0x40) || at + 19 > start + packet) continue;
    if (bytes[at] || bytes[at + 1] || bytes[at + 2] !== 1) continue;
    const stream = bytes[at + 3], flags = bytes[at + 7] >> 6;
    // Pictures, sound, and the private kind that Dolby sound uses.
    if (flags & 2 && (stream >= 0xc0 && stream <= 0xef || stream === 0xbd)) stamps(stream, at + 9, flags === 3);
  }
  return true;
}
export function pieceTiming(bytes: Uint8Array): Timing | null {
  let first = Infinity, last = -Infinity, count = 0;
  const whole = walk(bytes, null, (stream, at, both) => {
    if (stream < 0xe0) return;
    const time = stamp(bytes, both ? at + 5 : at);
    first = Math.min(first, time); last = Math.max(last, time); count++;
  });
  return whole && count > 1 && last > first ? { first, last, frame: Math.round((last - first) / (count - 1)) } : null;
}
/** The same piece, a moment later. */
export function laterPiece(piece: Uint8Array, by: number) {
  const bytes = piece.slice();
  walk(bytes, at => {
    const value = (bytes[at] * 2 ** 25 + (bytes[at + 1] << 17 | bytes[at + 2] << 9 | bytes[at + 3] << 1 | bytes[at + 4] >> 7) + by) % wrap, low = value % 2 ** 25;
    bytes[at] = Math.floor(value / 2 ** 25);
    bytes[at + 1] = low >> 17; bytes[at + 2] = low >> 9; bytes[at + 3] = low >> 1;
    bytes[at + 4] = bytes[at + 4] & 0x7f | (low & 1) << 7;
  }, (_stream, at, both) => { restamp(bytes, at, by); if (both) restamp(bytes, at + 5, by); });
  return bytes;
}
/** How much later a piece has to be to follow the one before it. Pieces of one transcode keep the same answer. */
export function leadAfter(before: { last: number | null; lead: number } | undefined, { first, frame }: Timing) {
  if (!before || before.last === null || first > before.last || before.last - first > furthest) return 0;
  return first + before.lead > before.last ? before.lead : before.last + frame - first;
}
