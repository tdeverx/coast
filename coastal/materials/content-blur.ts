import { blur, curve } from '../tokens/materials';
import { progressiveRamp, progressiveSigmas } from './liquid-glass/vendor/render/progressive';

/** The progressive blur the glass draws, for what stands in a box instead of what is behind it. Same strength, same curve, same steps between. */
export const most = blur.progressiveBlur!;
export const sigmas = progressiveSigmas(most);

/** Places the parts are read at. Between two of them the browser goes straight. */
const places = Array.from({ length: 65 }, (_, i) => i / 64);

/** How much each blur has in it at a place from 0 to 1, the sharp one first. Mixed by variance and rounded where two steps meet, as `progressiveAt` in glass.frag.glsl. */
export function parts(at: number): number[] {
  const steps = [0, ...sigmas].map((sigma) => sigma * sigma), found = steps.map(() => 0), last = steps.length - 1;
  const wanted = Math.min((most * progressiveRamp(at, curve)) ** 2, steps[last]!);
  const next = Math.max(1, steps.findIndex((step) => step >= wanted)), low = steps[next - 1]!, share = (wanted - low) / (steps[next]! - low), knot = share < 0.5 ? next - 1 : next;
  if (knot > 0 && knot < last) {
    const before = steps[knot]! - steps[knot - 1]!, after = steps[knot + 1]! - steps[knot]!, span = Math.min(0.25 * Math.min(before, after), most * most - steps[knot]!), off = wanted - steps[knot]!;
    if (span > 0 && Math.abs(off) < span) {
      const right = (off + span) ** 2 / (4 * span);
      found[knot - 1] = (right - off) / before;
      found[knot + 1] = right / after;
      found[knot] = 1 - found[knot - 1]! - found[knot + 1]!;
      return found;
    }
  }
  found[next - 1] = 1 - share;
  found[next] = share;
  return found;
}

const all = places.map(parts);
/** For each blur, how much of it there is along the way, as the table of an SVG filter. The first is how much of the sharp one is gone. */
export const tables = [0, ...sigmas].map((_, level) => all.map((found) => (level ? found[level]! : 1 - found[0]!).toFixed(4)).join(' '));

/** A picture that says how far along the way a place is, by how much of it is there: all of it at `edge`. */
export function way(edge: 'top' | 'right' | 'bottom' | 'left') {
  const across = edge === 'left' || edge === 'right', from = edge === 'left' || edge === 'top' ? 0 : 1;
  const ends = across ? `x1='${from}' x2='${1 - from}' y1='0' y2='0'` : `x1='0' x2='0' y1='${from}' y2='${1 - from}'`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256' viewBox='0 0 1 1' preserveAspectRatio='none'><linearGradient id='way' ${ends}><stop/><stop offset='1' stop-opacity='0'/></linearGradient><rect width='1' height='1' fill='url(#way)'/></svg>`)}`;
}
