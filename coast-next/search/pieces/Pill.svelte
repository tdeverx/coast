<!--
  The bar itself: one piece of glass. At rest it is a pill at the top left: search, the page you are on and the place it is in. The magnifying glass never changes.
  It opens where it stands, as the same piece of glass, so the magnifying glass stays put.
  Open, it is the field you type in, with everything you can reach under it.
-->
<script lang="ts">
  import Material from '../../../coastal/materials/liquid-glass/Material.svelte';
  import { drawn } from '../../../coastal/materials/materials';
  import { tintOf, useAnswer } from '../../../coastal/materials/answer.svelte';
  import { provideRoom } from '../../../coastal/materials/room';
  import Swap from '../../../coastal/materials/Swap.svelte';
  import { useBar } from '../brain/bar.svelte';
  import Cells from './Cells.svelte';
  import Field from './Field.svelte';
  import { useWidth } from './motion.svelte';
  const widens = useWidth();
  const bar = useBar();
  let element = $state<HTMLElement>();
  const answer = useAnswer(() => !bar.open, () => false);
  const steps = $derived(answer.steps), tint = $derived(tintOf(steps, element));
  $effect(() => { bar.button = element; });
  $effect(() => (element ? answer.watch(element) : undefined));
  widens(() => element, () => bar.open);
  // As wide as it is, and as high as what it opens to.
  provideRoom({ now: 'fill' });
</script>

<Material bind:element class="bar-pill" data-bar="" data-open={bar.open ? '' : undefined} options={drawn('glass', undefined, undefined, tint)}
  role={bar.open ? undefined : 'button'} tabindex={bar.open ? undefined : 0} aria-label={bar.open ? undefined : `Search and go. You are on ${bar.here.name}, ${bar.here.world.name}`}
  onclick={bar.open ? undefined : () => void bar.show()}
  onkeydown={(event: KeyboardEvent) => { if (!bar.open && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); void bar.show(); } }}>
  <Field {steps} />
  <Swap id={bar.open ? `${bar.query ? 'found' : 'open'} ${bar.path.map((item) => item.id).join(' ')}` : undefined} what={bar.open ? bar.list : undefined}>{#snippet children(list, now)}<Cells {list} {now} />{/snippet}</Swap>
</Material>

<style>
  :global(.bar-pill) {
    --open: min(calc(var(--size-panel) + 2 * var(--space-section)), calc(100vw - 2 * var(--space-edge)));
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    width: max-content;
    max-width: min(var(--size-panel), calc(100vw - 2 * calc(var(--reach-blur) - var(--space-edge))));
    /* One line high this is a capsule, so the corner never has to change. */
    --corner: var(--radius);
    border-radius: var(--corner);
    overflow: clip;
    pointer-events: auto;
    cursor: pointer;
  }
  :global(.bar-pill[data-open]) { width: var(--open); max-width: none; cursor: auto; }
  :global(.bar-pill[data-lg-fallback]) { background: var(--fill-shade); }
</style>
