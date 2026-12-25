<!-- One cover for every thing, dropped on the pile it belongs to. The piles are real ones: each cover lies on the one before, and the higher the pile, the more there are. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import type { Heaped } from './data';
  let { things, piles, on, names }: {
    things: Heaped[];
    /** How many piles there are. */
    piles: number;
    /** The chosen pile. The others step back. */
    on?: number;
    /** What each is called, along the foot. */
    names?: string[];
  } = $props();
  const { share } = useMotion();
  let wide = $state(0), high = $state(0), control = $state(44), there = $state(false);
  const measure: Attachment<HTMLElement> = (node) => resized(() => { wide = node.clientWidth; high = node.clientHeight; control = parseFloat(getComputedStyle(node).getPropertyValue('--size-control')) || control; }, node);
  const sorted = $derived(Array.from({ length: piles }, (_, pile) => things.filter((one) => one.pile === pile))), most = $derived(Math.max(1, ...sorted.map(({ length }) => length)));
  /** A cover is as wide as its pile, until that is wider than a cover ever is: then there are more beside each other. */
  const across = $derived(Math.max(1, Math.round(wide / piles / (2 * control)))), rows = $derived(Math.ceil(most / across));
  /** How far each lies above the one under it: clear of it where there is room, and else so that the highest pile reaches the top. */
  const step = $derived.by(() => { const cover = (wide / piles / across) * 1.5; return rows > 1 ? Math.max(0, Math.min(cover, (high - cover) / (rows - 1))) : 0; });
  // They fall once they are in sight, all in one movement.
  $effect(() => { if (wide) there = true; });
</script>

<span class="heaps" class:named={!!names} style:--piles={piles} style:--across={across} style:--step={`${step.toFixed(2)}px`}>
  <span class="piles" {@attach measure} {@attach share('--there', () => there, 'push')}>{#each sorted as pile, i (i)}<span class="pile" class:back={on !== undefined && on !== i} data-i={i}>{#each pile as one, k (one.id)}<span class="one" style:--row={Math.floor(k / across)} style:--col={k % across}><img src={one.art} alt="" draggable="false" loading="lazy" /></span>{/each}</span>{/each}</span>
  {#if names}<span class="names">{#each names as name, i (name)}<span data-i={i}><Text role="small" quiet={on !== i}>{name}</Text></span>{/each}</span>{/if}
</span>

<style>
  .heaps { --piles: 1; --across: 1; --step: 0px; position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); gap: var(--space-tight); }
  .named { grid-template-rows: minmax(0, 1fr) auto; }
  .piles, .names { display: grid; grid-template-columns: repeat(var(--piles), minmax(0, 1fr)); }
  .piles { --there: 0; overflow: clip; container-type: size; }
  .names { text-align: center; }
  .pile { position: relative; }
  /* The last one to land lies on top and is whole. Of the ones under it the foot is in sight. */
  .one { --row: 0; --col: 0; --corner: var(--space-tight); position: absolute; left: calc(var(--col) * 100% / var(--across)); bottom: calc(var(--row) * var(--step)); width: calc(100% / var(--across)); aspect-ratio: var(--shape-poster); padding: calc(var(--size-line) / 2); translate: 0 calc((var(--there) - 1) * (1 + var(--row) / 4) * 100cqh); }
  img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: var(--corner); }
  .one::after { content: ''; position: absolute; inset: calc(var(--size-line) / 2); border-radius: var(--corner); background: transparent; transition: background var(--motion); }
  .back > .one::after { background: var(--fill-shade); }
</style>
