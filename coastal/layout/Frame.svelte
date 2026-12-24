<!--
  The whole screen. Takes one snippet per layer and stacks them in the order of tokens/layers.ts.
  A layer lets the pointer through. Only what stands in it can be touched.
  Nothing else in the kit, or built on it, decides what sits on top of what.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { GlassScene } from '../materials/liquid-glass';
  import { linkScroll } from '../materials/liquid-glass/linked-scroll';
  import { linkTo } from '../materials/linked.svelte';
  import MaterialScene from '../materials/liquid-glass/MaterialScene.svelte';
  import { layers, reading, type LayerName } from '../tokens/layers';
  import '../tokens/tokens.css';
  import '../tokens/corners.css';
  import '../tokens/base.css';

  const filled: Partial<Record<LayerName, Snippet>> = $props();
  // The highest layer that covers the rest. Everything below it is out of reach.
  const cover = $derived(layers.findLastIndex((layer) => 'covers' in layer && !!filled[layer.name]));
  let element = $state<HTMLDivElement>(), scene = $state.raw<GlassScene>();
  const link = linkTo(() => scene);
  $effect(() => (element ? linkScroll(element, link) : undefined));
</script>

<MaterialScene bind:element bind:scene class="coastal-frame" appearance="dark" options={{ presentation: 'direct' }}>
  {#each reading as { layer, z } (layer.name)}
    {@const content = filled[layer.name]}
    <div class="layer" class:flows={'flows' in layer} data-layer={layer.name} style:z-index={z} inert={z < cover}>
      {@render content?.()}
    </div>
  {/each}
</MaterialScene>

<style>
  :global(.coastal-frame) { isolation: isolate; }
  .layer { position: fixed; inset: 0; isolation: isolate; pointer-events: none; }
  .flows { position: relative; }
</style>
