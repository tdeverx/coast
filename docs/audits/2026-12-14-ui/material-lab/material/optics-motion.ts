import type { OpticalTuning } from '../../../../../src/lib/ui/materials/liquid-glass/vendor/core/material';
import { DEFAULT_REFLECTION_EDGE, REFLECTION_EDGES, type ReflectionEdges, type Rgba } from '../../../../../src/lib/ui/materials/liquid-glass/vendor/protocol';

export interface LabOpticalFrame {
  optics: OpticalTuning;
  tint: Rgba;
  radius: number;
  smoothing: number;
  specular: boolean;
}

export const OPTICS_MOTION_MS = 220;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function labTint(hex: string, strength: number): Rgba {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255, strength];
}

export function tintCSS([r, g, b, a]: Rgba): string | null {
  if (a <= 0) return null;
  return '#' + [r, g, b, a].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
}

function mixTint(a: Rgba, b: Rgba, t: number): Rgba {
  const opacity = lerp(a[3], b[3], t);
  if (opacity <= 0) return b;
  // A fully transparent endpoint has no colour to bleed into the visible one.
  const weight = b[3] * t / opacity;
  return [lerp(a[0], b[0], weight), lerp(a[1], b[1], weight), lerp(a[2], b[2], weight), opacity];
}

export function mixLabOptics(from: LabOpticalFrame, to: LabOpticalFrame, t: number): LabOpticalFrame {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const a = from.optics, b = to.optics;
  const mix: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(b)) {
    const previous: unknown = a[key as keyof OpticalTuning];
    mix[key] = typeof previous === 'number' && typeof value === 'number' ? lerp(previous, value, t) : value;
  }
  const angle = a.lightAngle ?? 0;
  const turn = ((b.lightAngle ?? angle) - angle + 540) % 360 - 180;
  mix.lightAngle = (angle + turn * t + 360) % 360;
  const edges: ReflectionEdges = {};
  for (const side of REFLECTION_EDGES) {
    const left = a.reflectionEdges?.[side] ?? DEFAULT_REFLECTION_EDGE;
    const right = b.reflectionEdges?.[side] ?? DEFAULT_REFLECTION_EDGE;
    edges[side] = [lerp(left[0], right[0], t), lerp(left[1], right[1], t), lerp(left[2], right[2], t), lerp(left[3], right[3], t)];
  }
  mix.reflectionEdges = edges;
  // A pattern or mask mode is categorical: fade the old pattern out before showing the new one.
  // If one end has no texture, fade the other end across the entire interval.
  if (a.textureStyle !== b.textureStyle || a.textureFollowsFrost !== b.textureFollowsFrost) {
    const oldStrength = a.frostTexture ?? 0;
    const newStrength = b.frostTexture ?? 0;
    const change = oldStrength === 0 ? 0 : newStrength === 0 ? 1 : 0.5;
    const old = t < change;
    mix.textureStyle = old ? a.textureStyle : b.textureStyle;
    mix.textureFollowsFrost = old ? a.textureFollowsFrost : b.textureFollowsFrost;
    mix.frostTexture = old ? oldStrength * (1 - t / change) : newStrength * (t - change) / (1 - change);
  }
  return {
    optics: mix as OpticalTuning, tint: mixTint(from.tint, to.tint, t),
    radius: lerp(from.radius, to.radius, t), smoothing: lerp(from.smoothing, to.smoothing, t),
    specular: t < 0.5 ? from.specular : to.specular,
  };
}
