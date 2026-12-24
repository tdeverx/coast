<!--
  The bar itself: one piece of glass. At rest it says where you are, and is as wide as that.
  Open, it is the field you type in, and holds whatever a take puts under that.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Material from '../../../coastal/materials/liquid-glass/Material.svelte';
  import { drawn } from '../../../coastal/materials/materials';
  import { useBar } from '../brain/bar.svelte';
  import Field from './Field.svelte';
  import { useMotion } from './motion.svelte';
  const { grows } = useMotion();
  let { children }: {
    /** What the glass opens to, under the field. */
    children?: Snippet;
  } = $props();
  const bar = useBar();
  let element = $state<HTMLElement>();
  $effect(() => { bar.button = element; });
  grows(() => element, () => [bar.open, bar.said, bar.at, bar.list, bar.path]);
</script>

<Material bind:element class="bar-pill" data-bar="" data-open={bar.open ? '' : undefined} options={drawn('glass')}
  role={bar.open ? undefined : 'button'} tabindex={bar.open ? undefined : 0} aria-label={bar.open ? undefined : `Search and go. You are in ${bar.here.name}`}
  onclick={bar.open ? undefined : () => void bar.show()}
  onkeydown={(event: KeyboardEvent) => { if (!bar.open && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); void bar.show(); } }}>
  <Field />
  {#if bar.open}{@render children?.()}{/if}
</Material>

<style>
  :global(.bar-pill) {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    width: max-content;
    max-width: min(var(--size-panel), calc(100vw - 2 * calc(var(--reach-blur) - var(--space-edge))));
    border-radius: var(--radius);
    overflow: hidden;
    pointer-events: auto;
    cursor: pointer;
  }
  :global(.bar-pill[data-open]) { width: min(var(--size-panel), calc(100vw - 2 * var(--space-edge))); max-width: none; cursor: auto; }
  :global(.bar-pill[data-lg-fallback]) { background: var(--fill-shade); }
</style>
