export { default as Material, default as GlassSurface } from './Material.svelte';
export { default as MaterialScene, default as GlassScene } from './MaterialScene.svelte';
export { default as GlassGroup } from './GlassGroup.svelte';
export { default as GlassMorph } from './GlassMorph.svelte';
export { default as GlassHighlight } from './GlassHighlight.svelte';
export { useMaterialScene, useMaterialScene as useGlassScene, useHasGlassScene } from './scene-context';
export { useMaterialGroup, useMaterialSurface, useMaterialSurface as useGlassSurfaceContext } from './surface-context';
export type { SurfaceOptions, GlassSceneOptions, GlassScene as GlassSceneHandle, GlassSurfaceHandle, GlassTone, TintAmount, TelemetryReport } from './vendor';
export { preloadGlassEngine, useGlassSurface, useMaterialTelemetry, useMaterialTelemetry as useGlassTelemetry, useMaterialTone, useMaterialTone as useGlassTone } from './inspection.svelte';
export * from './controls';
export * from './overlays';
export * from './compositions';

import type { ComponentProps } from 'svelte';
export type GlassSceneProps = ComponentProps<typeof import('./MaterialScene.svelte').default>;
export type GlassSurfaceProps = ComponentProps<typeof import('./Material.svelte').default>;
export type GlassSurfaceOwnProps = Pick<GlassSurfaceProps,
  'enter' | 'material' | 'tint' | 'radius' | 'smoothing' | 'labelsInGlass' | 'bleed' | 'floating' |
  'appearance' | 'adaptive' | 'specular' | 'render' | 'children'>;
export type GlassGroupProps = ComponentProps<typeof import('./GlassGroup.svelte').default>;
export type GlassMorphProps = ComponentProps<typeof import('./GlassMorph.svelte').default>;
export type GlassHighlightProps = ComponentProps<typeof import('./GlassHighlight.svelte').default>;
