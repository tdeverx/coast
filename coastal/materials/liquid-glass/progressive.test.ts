import { expect, test } from 'bun:test';
import { PROGRESSIVE_SIGMAS, progressiveBands } from './vendor/render/progressive';

// The mix as glass.frag.glsl makes it (`progressiveSigmaAt` and `progressiveAt`): which blurs show at `t`, 0 being none.
function shown(t: number, maximum: number, curve: number): number[] {
  const levels = [0, ...PROGRESSIVE_SIGMAS], squared = levels.map((sigma) => sigma * sigma);
  const ramp = t / (2 ** (2 * curve) * (1 - t) + t);
  const sigma = maximum * ramp * ramp * (3 - 2 * ramp), variance = sigma * sigma;
  const next = Math.max(1, levels.findIndex((level, index) => index > 0 && sigma <= level));
  const weight = (variance - squared[next - 1]!) / (squared[next]! - squared[next - 1]!);
  const knot = weight < 0.5 ? next - 1 : next;
  if (knot > 0 && knot < 6) {
    const span = Math.min(0.25 * Math.min(squared[knot]! - squared[knot - 1]!, squared[knot + 1]! - squared[knot]!), maximum ** 2 - squared[knot]!);
    if (span > 0 && Math.abs(variance - squared[knot]!) < span) return [knot - 1, knot, knot + 1];
  }
  return weight >= 1 ? [next] : weight > 0 ? [next - 1, next] : [next - 1];
}

test('every blur is made wherever the mix shows it', () => {
  for (const maximum of [1, 3.5, 8, 20, 24, 32]) for (const curve of [-1, -0.4, 0, 0.7]) {
    const bands = progressiveBands(maximum, curve);
    for (let step = 0; step <= 2000; step += 1) for (const level of shown(step / 2000, maximum, curve)) {
      if (level === 0) continue;
      const band = bands[level - 1]!;
      expect(band.from - 1e-3 <= step / 2000 && step / 2000 <= band.to + 1e-3, `strength ${maximum}, curve ${curve}, blur ${level} at ${step / 2000}`).toBe(true);
    }
  }
});

test('the fine blurs, which cost the most, stay narrow', () => {
  const [finest] = progressiveBands(24, -0.4);
  expect(finest!.to - finest!.from).toBeLessThan(0.3);
});
