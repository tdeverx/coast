<!-- One cover for every thing, dropped on the pile it belongs to. -->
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
  let wide = $state(0), high = $state(0), there = $state(false);
  const measure: Attachment<HTMLElement> = (node) => resized(() => { wide = node.clientWidth; high = node.clientHeight; }, node);
  const sorted = $derived(Array.from({ length: piles }, (_, pile) => things.filter((one) => one.pile === pile))), most = $derived(Math.max(1, ...sorted.map(({ length }) => length)));
  /** As many beside each other as makes them biggest, and the highest pile reaches the top. */
  const across = $derived.by(() => {
    let best = 1, big = 0;
    for (let many = 1; many < 10; many += 1) { const size = Math.min(wide / piles / many, high / Math.ceil(most / many) / 1.5); if (size > big) { big = size; best = many; } }
    return best;
  });
  // They fall once they are in sight, all in one movement.
  $effect(() => { if (wide) there = true; });
</script>

<span class="heaps" class:named={!!names} style:--piles={piles} style:--across={across} style:--rows={Math.ceil(most / across)}>
  <span class="piles" {@attach measure} {@attach share('--there', () => there, 'push')}>{#each sorted as pile, i (i)}<span class="pile" class:back={on !== undefined && on !== i} data-i={i}>{#each pile as one, k (one.id)}<span class="one" style:--row={Math.floor(k / across)}><img src={one.art} alt="" draggable="false" loading="lazy" /></span>{/each}</span>{/each}</span>
  {#if names}<span class="names">{#each names as name, i (name)}<span data-i={i}><Text role="small" quiet={on !== i}>{name}</Text></span>{/each}</span>{/if}
</span>

<style>
  .heaps { --piles: 1; --across: 1; --rows: 1; position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); gap: var(--space-tight); }
  .named { grid-template-rows: minmax(0, 1fr) auto; }
  .piles, .names { display: grid; grid-template-columns: repeat(var(--piles), minmax(0, 1fr)); }
  .piles { --there: 0; overflow: clip; container-type: size; }
  .names { text-align: center; }
  .pile { position: relative; display: flex; flex-wrap: wrap-reverse; align-content: flex-start; padding-inline: calc(var(--size-line) / 2); }
  .one { --row: 0; --corner: calc(var(--space-tight) / 2); position: relative; width: calc(100% / var(--across)); height: calc(100cqh / var(--rows)); padding: calc(var(--size-line) / 2); translate: 0 calc((var(--there) - 1) * (1 + var(--row) / 4) * 100cqh); }
  img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: var(--corner); }
  .one::after { content: ''; position: absolute; inset: calc(var(--size-line) / 2); border-radius: var(--corner); background: transparent; transition: background var(--motion); }
  .back > .one::after { background: var(--fill-shade); }
</style>
