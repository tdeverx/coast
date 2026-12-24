export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const plain = [1, 2, 5], hours = [5, 10, 15, 30, 60, 120, 240, 300, 600, 1200, 3000, 6000, 12000, 30000, 60000];
/** Clean steps that reach the top value. Minutes step in clock time, everything else in 1, 2, 5. */
export function ticks(max: number, kind: 'count' | 'minutes' = 'count', want = 3) {
  if (!(max > 0)) return { top: 1, steps: [] as number[] };
  let step = hours.find(h => max / h <= want + 1) ?? 0;
  if (kind === 'count' || !step) { step = Math.max(1, 10 ** Math.floor(Math.log10(max / want))); for (const m of [...plain, 10]) if (max / (step * m) <= want + .5) { step *= m; break; } }
  const steps = Array.from({ length: Math.floor(max / step) }, (_, i) => (i + 1) * step);
  return { top: Math.max(max * 1.04, steps.at(-1) ?? 0), steps };
}
export const count = (v: number) => v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e4 ? `${+(v / 1e3).toFixed(1)}K` : Math.round(v).toLocaleString('en-GB');
export function minutes(v: number) {
  const m = Math.round(v), h = Math.floor(m / 60);
  if (h >= 100 || m && m % 60 === 0) return `${h.toLocaleString('en-GB')}h`;
  return h ? `${h}h ${m % 60}m` : `${m}m`;
}
export type Table = { head: string[]; rows: (string | number)[][] };
