<!--
  The bar itself: one piece of glass. At rest it is a button like the one for the hub: where you are, and a way to search.
  Open, it is the field you type in, with everything you can reach under it.
-->
<script lang="ts">
  import Material from '../../../coastal/materials/liquid-glass/Material.svelte';
  import { drawn } from '../../../coastal/materials/materials';
  import { useBar } from '../brain/bar.svelte';
  import Cells from './Cells.svelte';
  import Field from './Field.svelte';
  import { useArrivals } from './motion.svelte';
  const { grows } = useArrivals();
  const bar = useBar();
  let element = $state<HTMLElement>();
  $effect(() => { bar.button = element; });
  grows(() => element, () => [bar.open, bar.said, bar.at, bar.list, bar.path], () => (bar.path.length || bar.query ? 'push' : 'carry'));
</script>

<Material bind:element class="bar-pill" data-bar="" data-open={bar.open ? '' : undefined} options={drawn('glass')}
  role={bar.open ? undefined : 'button'} tabindex={bar.open ? undefined : 0} aria-label={bar.open ? undefined : `Search and go. You are in ${bar.here.name}`}
  onclick={bar.open ? undefined : () => void bar.show()}
  onkeydown={(event: KeyboardEvent) => { if (!bar.open && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); void bar.show(); } }}>
  <Field />
  {#if bar.open}<Cells />{/if}
</Material>

<style>
  :global(.bar-pill) {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    width: max-content;
    max-width: min(var(--size-panel), calc(100vw - 2 * calc(var(--reach-blur) - var(--space-edge))));
    margin-inline: auto;
    border-radius: var(--radius-round);
    overflow: hidden;
    pointer-events: auto;
    cursor: pointer;
  }
  :global(.bar-pill[data-open]) { width: min(calc(var(--size-panel) + 2 * var(--space-section)), calc(100vw - 2 * var(--space-edge))); max-width: none; border-radius: var(--radius); cursor: auto; }
  :global(.bar-pill[data-lg-fallback]) { background: var(--fill-shade); }
</style>
