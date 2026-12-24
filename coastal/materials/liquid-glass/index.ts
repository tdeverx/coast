// The whole of the glass, for a piece of the kit that needs more than Surface gives it.
// Pages never import this. The refactor's second names for the same things are left out.
export { default as Material } from './Material.svelte';
export { default as MaterialScene } from './MaterialScene.svelte';
export { default as GlassGroup } from './GlassGroup.svelte';
export { default as GlassMorph } from './GlassMorph.svelte';
export { default as GlassHighlight } from './GlassHighlight.svelte';
export { useHasGlassScene, useMaterialScene } from './scene-context';
export { useMaterialGroup, useMaterialSurface } from './surface-context';
export { preloadGlassEngine, useGlassSurface, useMaterialTelemetry, useMaterialTone } from './inspection.svelte';
export { linkWheelScroll } from './linked-wheel-scroll';
export type { GlassScene, GlassSceneOptions, GlassSurfaceHandle, GlassTone, SurfaceOptions, TelemetryReport, TintAmount } from './vendor';
export type { OpticalTuning } from './vendor/core/material';
