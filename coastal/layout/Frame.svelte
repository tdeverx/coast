<!--
  The whole screen. Takes one snippet per layer and stacks them in the order of tokens/layers.ts.
  A layer lets the pointer through. Only what stands in it can be touched.
  Nothing else in the kit, or built on it, decides what sits on top of what.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { GlassScene } from '../materials/liquid-glass';
  import { linkWheelScroll } from '../materials/liquid-glass/linked-wheel-scroll';
  import MaterialScene from '../materials/liquid-glass/MaterialScene.svelte';
  import { layers, type LayerName } from '../tokens/layers';
  import '../tokens/tokens.css';
  import '../tokens/base.css';

  let { children, ...filled }: Partial<Record<LayerName, Snippet>> & {
    /** Pieces that travel between layers. They start here and are never seen here. */
    children?: Snippet;
  } = $props();
  // The highest layer that covers the rest. Everything below it is out of reach.
  const cover = $derived(layers.findLastIndex((layer) => 'covers' in layer && !!filled[layer.name]));
  let element = $state<HTMLDivElement>(), scene = $state.raw<GlassScene>();
  $effect(() => (element ? linkWheelScroll(element, () => scene) : undefined));
</script>

<MaterialScene bind:element bind:scene class="coastal-frame" appearance="dark" options={{ presentation: 'direct' }}>
  {#each layers as layer, z (layer.name)}
    {@const content = filled[layer.name]}
    <div class="layer" class:flows={'flows' in layer} data-layer={layer.name} style:z-index={z} inert={z < cover}>
      {@render content?.()}
    </div>
  {/each}
  {@render children?.()}
</MaterialScene>

<style>
  :global(.coastal-frame) { isolation: isolate; }
  .layer { position: fixed; inset: 0; isolation: isolate; pointer-events: none; }
  .flows { position: relative; }
</style>
