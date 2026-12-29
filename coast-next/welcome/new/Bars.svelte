<!--
  Concept piece, not in the kit: how much of something, each part in the picture of what it was.
  Standing, they are days beside each other, each as high as its share of the most, with its day on top, so the bars themselves stand as far from the foot of the glass as from its sides. Lying, they are people in one line, each as wide as their share of all the room, and the rest of it is free.
-->
<script lang="ts" module>
  export type Bar = { id: string; label: string; art: string; /** From 0 to 1. */ much: number; short?: string };
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { Text } from '../../../coastal';
  import { useAnswer } from '../../../coastal/materials/answer.svelte';
  import { useLink, useMotion } from '../../../coastal/materials/linked.svelte';
  import { pointed } from '../../../coastal/materials/pointed';
  import { unbroken } from '../../../coastal/materials/unbroken';
  import { motions } from '../../../coastal/tokens/motion';
  let { bars, lying = false, picked, label, onpoint, onpick }: { bars: Bar[]; lying?: boolean; picked?: string; label: string; onpoint: (id?: string) => void; onpick?: (id: string) => void } = $props();
  const { follow } = useMotion(), answers = new Map<string, ReturnType<typeof useAnswer>>();
  /** They grow from nothing one after the other, once, when they first come. */
  const link = useLink();
  let grown = $state(0);
  $effect(() => { let passed = 0; const many = untrack(() => bars.length); return link.run((dt) => { passed += 1000 * dt; grown = Math.min(many, Math.floor(passed / motions.refocus.step)); if (grown < many) return true; grown = Infinity; return false; }); });
  const answerOf = (id: string) => { let one = answers.get(id); if (!one) answers.set(id, (one = useAnswer(() => true, () => picked === id))); return one; };
</script>

<div class="bars" class:lying data-corner={lying ? '' : undefined} role="group" aria-label={label}>
  {#each bars as bar, i (bar.id)}{@const answer = answerOf(bar.id)}
    <button type="button" aria-label={bar.label} aria-pressed={onpick ? picked === bar.id : undefined} onclick={() => onpick?.(bar.id)} onfocusin={() => onpoint(bar.id)} onfocusout={() => onpoint()} {@attach answer.watch} {@attach (node) => pointed(node, (over) => onpoint(over ? bar.id : undefined))} {@attach follow('--much', () => (i < grown ? bar.much : 0), 'push', '')}>
      {#if bar.short}<Text role="small" quiet>{bar.short}</Text>{/if}
      <span class="bar" data-corner><img data-cover {@attach unbroken} src={bar.art} alt="" draggable="false" /><span class="tint" data-tint data-answer={answer.steps}></span></span>
    </button>
  {/each}
</div>

<style>
  .bars { --corner-in: var(--outer-corner, var(--radius)); display: flex; align-items: end; gap: var(--space-tight); height: var(--height-rows); }
  .lying { height: var(--size-control); --corner: var(--corner-in); --side: var(--size-control); background: var(--fill-quiet); }
  button { --much: 0; flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; justify-content: end; align-items: center; gap: var(--space-tight); padding: 0; border: 0; background: none; color: inherit; cursor: pointer; pointer-events: auto; }
  .bar { --corner: var(--corner-in); --side: var(--size-control-small); position: relative; display: block; width: 100%; height: max(var(--space-nest), calc(var(--much) * (100% - var(--space-edge)))); overflow: hidden; }
  .lying button { flex: none; width: max(var(--space-nest), calc(var(--much) * 100%)); }
  .lying .bar { height: 100%; }
  .tint { position: absolute; inset: 0; }
</style>
