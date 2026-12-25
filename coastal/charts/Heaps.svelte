<!-- One cover for every thing, dropped on the pile it belongs to. Every cover is whole, a few beside each other, and the higher the pile, the more there are. -->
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
  // by hand: one control in px, until it is measured
  let wide = $state(0), high = $state(0), control = $state(44), there = $state(false);
  const measure: Attachment<HTMLElement> = (node) => resized(() => { wide = node.clientWidth; high = node.clientHeight; control = parseFloat(getComputedStyle(node).getPropertyValue('--size-control')) || control; }, node);
  const sorted = $derived(Array.from({ length: piles }, (_, pile) => things.filter((one) => one.pile === pile))), most = $derived(Math.max(1, ...sorted.map(({ length }) => length)));
  /** Whole covers, up to three beside each other in a pile. Every thing gets one where they are then still big enough to tell apart; where not, one cover stands for as few as makes them so. */
  const fit = $derived.by(() => {
    // by hand: the room between two piles and the smallest cover that still reads, as shares of a control
    const room = wide / piles - 0.2 * control, enough = 0.28 * control;
    let best = { across: 1, size: 0, each: 1 };
    for (let each = 1; each <= most; each += 1) {
      // by hand: at most three covers beside each other on a pile
      for (let across = 1; across <= 3; across += 1) {
        // by hand: a cover is a quarter higher than it is wide
        const size = Math.min(room / across, high / Math.ceil(Math.ceil(most / each) / across) / 1.25);
        if (size > best.size) best = { across, size, each };
      }
      if (best.size >= Math.min(enough, room)) break;
    }
    return best;
  });
  const drawn = $derived(sorted.map((pile) => pile.filter((_, k) => k % fit.each === 0)));
  // They fall once they are in sight, all in one movement.
  $effect(() => { if (wide) there = true; });
</script>

<span class="heaps" class:named={!!names} style:--piles={piles} style:--across={fit.across} style:--size={`${Math.max(0, fit.size).toFixed(2)}px`}>
  <span class="piles" {@attach measure} {@attach share('--there', () => there, 'push')}>{#each drawn as pile, i (i)}<span class="pile" class:back={on !== undefined && on !== i} data-i={i}>{#each pile as one, k (one.id)}<span class="one" style:--row={Math.floor(k / fit.across)} style:--col={k % fit.across}><img src={one.art} alt="" draggable="false" loading="lazy" /></span>{/each}</span>{/each}</span>
  {#if names}<span class="names">{#each names as name, i (name)}<span data-i={i}><Text role="small" quiet={on !== i}>{name}</Text></span>{/each}</span>{/if}
</span>

<style>
  .heaps { --piles: 1; --across: 1; --size: 0px; position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); gap: var(--space-tight); }
  .named { grid-template-rows: minmax(0, 1fr) auto; }
  .piles, .names { display: grid; grid-template-columns: repeat(var(--piles), minmax(0, 1fr)); }
  .piles { --there: 0; overflow: clip; container-type: size; }
  .names { text-align: center; }
  .pile { position: relative; }
  /* Each is whole, in rows from the foot up, and the pile stands in the middle of its place. by hand: a cover is a quarter higher than it is wide, and a higher row falls from further up */
  .one { --row: 0; --col: 0; --corner: calc(var(--space-tight) / 2); position: absolute; left: calc(100% / 2 + (var(--col) - var(--across) / 2) * var(--size)); bottom: calc(var(--row) * var(--size) * 1.25); width: var(--size); height: calc(var(--size) * 1.25); padding: calc(var(--size-line) / 2); translate: 0 calc((var(--there) - 1) * (1 + var(--row) / 4) * 100cqh); }
  img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: var(--corner); }
  .one::after { content: ''; position: absolute; inset: calc(var(--size-line) / 2); border-radius: var(--corner); background: transparent; transition: background var(--motion); }
  .back > .one::after { background: var(--fill-shade); }
</style>
