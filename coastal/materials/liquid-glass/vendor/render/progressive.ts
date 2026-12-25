/** Real Gaussian scale space for the progressive study; terminal level may be omitted. */
export const PROGRESSIVE_SIGMAS = [1.5, 3.5, 7, 14, 24, 32] as const;
export function progressiveSigmas(maximum = 0): readonly number[] {
  if (maximum <= 0) return [];
  const last = PROGRESSIVE_SIGMAS.findIndex(sigma => sigma >= maximum);
  return last < 0 ? PROGRESSIVE_SIGMAS : PROGRESSIVE_SIGMAS.slice(0, last + 1);
}

/**
 * Coast: the strength a progressive blur has reached at `t` of its way. The same ramp as
 * `progressiveSigmaAt` in glass.frag.glsl.
 */
export function progressiveRamp(t: number, curve: number): number {
  const ramp = t / (2 ** (2 * curve) * (1 - t) + t);
  return ramp * ramp * (3 - 2 * ramp);
}

/**
 * Coast: the blurs a progressive blur is mixed from, each with the only part of it that shows
 * that one (screen CSS px). Every place mixes two or three neighbouring strengths, so the fine
 * blurs, which cost the most, are made for a narrow band and not for the whole panel.
 */
export function progressiveBands(
  maximum: number,
  /** Or how strong it is at each place, when that is not one curve. It only ever grows. */
  curve: number | ((t: number) => number),
): readonly { readonly sigma: number; readonly from: number; readonly to: number }[] {
  const ramp = typeof curve === "number" ? (t: number) => progressiveRamp(t, curve) : curve;
  const sigmas = progressiveSigmas(maximum);
  const variance = [0, ...PROGRESSIVE_SIGMAS].map((sigma) => sigma * sigma);
  const at = (value: number): number => {
    if (value <= 0) return 0;
    const strength = Math.sqrt(value) / maximum;
    if (strength >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let step = 0; step < 24; step += 1) {
      const middle = (lo + hi) / 2;
      if (ramp(middle) < strength) lo = middle;
      else hi = middle;
    }
    return (lo + hi) / 2;
  };
  return sigmas.map((sigma, index) => {
    const level = index + 1;
    const before = variance[level - 1]!;
    const after = variance[level + 1] ?? Infinity;
    // Where the mix rounds its corners (a quarter of a step either side) it reaches one further.
    const from = at(before - 0.25 * (before - (variance[level - 2] ?? 0)));
    const to = index === sigmas.length - 1 ? 1 : at(after + 0.25 * ((variance[level + 2] ?? after * 2) - after));
    return { sigma, from, to };
  });
}
