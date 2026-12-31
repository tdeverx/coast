import type { GlassSceneOptions, SurfaceOptions } from './vendor';

const radiusKey = (value: SurfaceOptions['radius']) => Array.isArray(value) ? value.join(',') : value;

const surfaceKeys = [
  'smoothing', 'material', 'tint', 'labelsInGlass', 'bleed', 'body', 'overhang', 'overhangY',
  'lensHeight', 'floating', 'optics', 'shadowLift', 'appearance', 'adaptive', 'keepsTone', 'specular', 'steady', 'liftable', 'unshown',
] as const;

export function sameSurfaceOptions(a: SurfaceOptions, b: SurfaceOptions) {
  return radiusKey(a.radius) === radiusKey(b.radius) &&
    surfaceKeys.every((key) => Object.is(a[key], b[key]));
}

const sceneKeys = ['material', 'appearance', 'tintAmount', 'backdrop', 'telemetry', 'adaptive', 'adaptiveTint', 'adaptiveBlur', 'specular'] as const;

export function sameSceneOptions(a: GlassSceneOptions, b: GlassSceneOptions) {
  return sceneKeys.every((key) => Object.is(a[key], b[key]));
}
