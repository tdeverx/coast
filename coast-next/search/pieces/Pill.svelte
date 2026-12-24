<!--
  The bar itself: one piece of glass. At rest it is a pill at the top left: search, the page you are on and the place it is in. The magnifying glass never changes.
  It opens where it stands, as the same piece of glass, so the magnifying glass stays put.
  Open, it is the field you type in, with everything you can reach under it.
-->
<script lang="ts">
  import Material from '../../../coastal/materials/liquid-glass/Material.svelte';
  import { drawn } from '../../../coastal/materials/materials';
  import { tintOf, useAnswer } from '../../../coastal/materials/answer.svelte';
  import { useBar } from '../brain/bar.svelte';
  import Cells from './Cells.svelte';
  import Field from './Field.svelte';
  import { useArrivals } from './motion.svelte';
  const { grows } = useArrivals();
  const bar = useBar();
  let element = $state<HTMLElement>();
  const answer = useAnswer(() => !bar.open, () => false);
  const steps = $derived(answer.steps), tint = $derived(tintOf(steps, element));
  $effect(() => { bar.button = element; });
  $effect(() => (element ? answer.watch(element) : undefined));
  grows(() => element, () => [bar.open, bar.open && bar.list, bar.path], () => (bar.path.length || bar.query ? 'push' : 'carry'));
</script>

<Material bind:element class="bar-pill" data-bar="" data-open={bar.open ? '' : undefined} options={drawn('glass', undefined, undefined, tint)}
  role={bar.open ? undefined : 'button'} tabindex={bar.open ? undefined : 0} aria-label={bar.open ? undefined : `Search and go. You are on ${bar.here.name}, ${bar.here.world.name}`}
  onclick={bar.open ? undefined : () => void bar.show()}
  onkeydown={(event: KeyboardEvent) => { if (!bar.open && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); void bar.show(); } }}>
  <Field {steps} />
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
    --corner: var(--radius-round);
    border-radius: var(--corner);
    overflow: hidden;
    pointer-events: auto;
    cursor: pointer;
  }
  :global(.bar-pill[data-open]) { width: min(calc(var(--size-panel) + 2 * var(--space-section)), calc(100vw - 2 * var(--space-edge))); max-width: none; --corner: var(--radius); cursor: auto; }
  :global(.bar-pill[data-lg-fallback]) { background: var(--fill-shade); }
</style>
