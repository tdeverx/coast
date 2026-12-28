<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { GlassScene, GlassSceneOptions } from './vendor';
  import { injectStyles } from './vendor/scene/styles';
  import { provideMaterialScene, provideRunning } from './scene-context';
  import { provideFallbackAppearance } from './surface-context';
  import { getGlassEngine, loadGlassEngine } from './engine';
  import { sameSceneOptions } from './surface-options';

  type SceneSettings = Omit<GlassSceneOptions, 'root'>;
  type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & SceneSettings & {
    options?: SceneSettings;
    captureRoot?: HTMLElement;
    captureClosest?: string;
    children: Snippet;
    element?: HTMLDivElement;
    scene?: GlassScene;
  };

  let {
    options, captureRoot, captureClosest, children, element = $bindable(), scene = $bindable(),
    material = 'regular', appearance = 'auto', tintAmount = 'default',
    backdrop, telemetry = false, adaptive = true, adaptiveTint, adaptiveBlur, specular = false, ...attributes
  }: Props = $props();
  let prepared: { scene: GlassScene; options: SceneSettings } | undefined;
  const effective: SceneSettings = $derived({
    material, appearance, tintAmount, backdrop, telemetry, adaptive, adaptiveTint, adaptiveBlur, specular, ...options,
  });
  provideMaterialScene(() => scene);
  let running = $state(false);
  provideRunning(() => running);
  provideFallbackAppearance(() => {
    if (scene) return undefined;
    const look = effective.appearance;
    if (look && look !== 'auto') return look;
    return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark' : 'light';
  });

  $effect.pre(() => {
    if (typeof document !== 'undefined') injectStyles(document);
  });

  $effect(() => {
    if (!element) return;
    const host = element;
    const capture = captureRoot ?? (captureClosest ? host.closest<HTMLElement>(captureClosest) : null) ?? host;
    let active = true;
    let owned: GlassScene | undefined;
    const mount = (create: typeof import('./vendor').createGlassScene) => {
      if (!active) return;
      const config = untrack(() => effective);
      owned = create({ root: capture, ...config, onRunning: (is) => { if (active) running = is; } });
      prepared = { scene: owned, options: config };
      scene = owned;
    };
    const fail = (error: unknown) => {
      if (active) console.error('liquid-glass: the engine failed to load', error);
    };
    const create = getGlassEngine(untrack(() => effective.presentation));
    if (create) {
      try { mount(create); } catch (error) { fail(error); }
    } else {
      void loadGlassEngine().then(mount).catch(fail);
    }
    return () => {
      active = false;
      owned?.destroy();
      scene = undefined;
    };
  });

  $effect(() => {
    const owner = scene;
    const next = effective;
    if (!owner || (prepared?.scene === owner && sameSceneOptions(prepared.options, next))) return;
    owner.configure(next);
    prepared = { scene: owner, options: next };
  });
</script>

<div {...attributes} bind:this={element} data-lg-scene="">
  {@render children()}
</div>

<style>
  /* Glass that was gone comes up again, out of the plain bodies that stood in for it. */
  :global([data-lg-back] [data-lg-canvas]) { animation: back var(--motion); }
  @keyframes back { from { opacity: 0; } }
</style>
