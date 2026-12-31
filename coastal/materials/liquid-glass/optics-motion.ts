// From the material lab: one look of the glass turning into another.
import { resolveMaterial, type OpticalTuning } from './vendor/core/material';
import { DEFAULT_REFLECTION_EDGE, REFLECTION_EDGES, type ReflectionEdges } from './vendor/protocol';

const stock = resolveMaterial({ kind: 'clear', appearance: 'dark', width: 200, height: 120, tint: null });
/** What the glass does with a setting that is left out, so that one can move as well. */
const left: OpticalTuning = {
  bezel: stock.bezel, bend: 1, dispersion: stock.dispersion, rimProfile: 0,
  shine: 1, sheen: 1, lightAngle: 0, outline: stock.hairline, outlineCaps: stock.hairlineCap,
  blackLift: 0, contrast: 1, highlightRolloff: 0, saturation: 1, dimming: 0, minimumFrost: 0, frostTexture: 0,
  adaptiveTintWeight: 1, adaptiveBlurWeight: 1,
  shadow: 1, shadowX: stock.shadow?.x ?? 0, shadowY: stock.shadow?.y ?? 0,
  shadowBlur: stock.shadow?.blur ?? 0, shadowSpread: stock.shadow?.spread ?? 0,
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The glass `t` of the way from one look to the other. */
export function mixOptics(before: OpticalTuning, after: OpticalTuning, t: number): OpticalTuning {
  if (t <= 0) return before;
  if (t >= 1) return after;
  const a: OpticalTuning = { ...left, ...before }, b: OpticalTuning = { ...left, ...after };
  const mix: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(b)) {
    const previous: unknown = a[key as keyof OpticalTuning];
    mix[key] = typeof previous === 'number' && typeof value === 'number' ? lerp(previous, value, t) : value;
  }
  // A colour laid on it that comes or goes only changes in strength.
  if (a.cover || b.cover) {
    const from = a.cover ?? [b.cover![0], b.cover![1], b.cover![2], 0], to = b.cover ?? [from[0], from[1], from[2], 0];
    mix.cover = [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t), lerp(from[3], to[3], t)];
  }
  // The light takes the short way round.
  const angle = a.lightAngle ?? 0, turn = (((b.lightAngle ?? angle) - angle + 540) % 360) - 180;
  mix.lightAngle = (angle + turn * t + 360) % 360;
  const edges: ReflectionEdges = {};
  for (const side of REFLECTION_EDGES) {
    const from = a.reflectionEdges?.[side] ?? DEFAULT_REFLECTION_EDGE, to = b.reflectionEdges?.[side] ?? DEFAULT_REFLECTION_EDGE;
    edges[side] = [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t), lerp(from[3], to[3], t)];
  }
  mix.reflectionEdges = edges;
  // One pattern cannot turn into another: the old one fades out before the new one comes.
  // If one end has none, the other fades over the whole way.
  if (a.textureStyle !== b.textureStyle || a.textureFollowsFrost !== b.textureFollowsFrost) {
    const was = a.frostTexture ?? 0, will = b.frostTexture ?? 0;
    const change = was === 0 ? 0 : will === 0 ? 1 : 0.5, old = t < change;
    mix.textureStyle = old ? a.textureStyle : b.textureStyle;
    mix.textureFollowsFrost = old ? a.textureFollowsFrost : b.textureFollowsFrost;
    mix.frostTexture = old ? was * (1 - t / change) : (will * (t - change)) / (1 - change);
  }
  return mix as OpticalTuning;
}
