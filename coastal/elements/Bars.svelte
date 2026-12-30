<!--
  How much of something, each part in the picture of what it was. Standing, they are beside each other, each as high as its share of the most.
  Lying, they are in one line, each as wide as its share of all of it. They grow from nothing one after the other, once, when they first come.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { unbroken } from '../materials/unbroken';
  import { motions } from '../tokens/motion';
  import type { Bar } from './bars';
  import Text from './Text.svelte';
  let { bars, label, lying = false, onpoint, onpick }: {
    bars: Bar[];
    /** What a screen reader calls them together. */
    label: string;
    /** In one line, for shares of one thing. */
    lying?: boolean;
    /** The pointer or the keyboard is on this one, or on none. To say what it is where there is room for words. */
    onpoint?: (id?: string) => void;
    /** Leads to one of them. */
    onpick?: (id: string) => void;
  } = $props();
  const { follow } = useMotion(), answers = new Map<string, ReturnType<typeof useAnswer>>(), link = useLink();
  let grown = $state(0);
  $effect(() => { let passed = 0; const many = untrack(() => bars.length); return link.run((dt) => { passed += 1000 * dt; grown = Math.min(many, Math.floor(passed / motions.refocus.step)); if (grown < many) return true; grown = Infinity; return false; }); });
  const answerOf = (id: string) => { let one = answers.get(id); if (!one) answers.set(id, (one = useAnswer(() => true, () => false))); return one; };
</script>

<div class="bars" class:lying data-corner={lying ? '' : undefined} role="group" aria-label={label}>
  {#each bars as bar, i (bar.id)}{@const answer = answerOf(bar.id)}
    <button type="button" aria-label={bar.label} onclick={() => onpick?.(bar.id)} onfocusin={({ currentTarget }) => { if (currentTarget.matches(':focus-visible')) onpoint?.(bar.id); }} onfocusout={() => onpoint?.()} {@attach answer.watch} {@attach (node) => pointed(node, (over) => onpoint?.(over ? bar.id : undefined))} {@attach follow('--much', () => (i < grown ? bar.much : 0), 'push', '')}>
      {#if bar.short}<Text role="small" quiet>{bar.short}</Text>{/if}
      <span class="bar" data-corner>{#if bar.art}<img data-cover {@attach unbroken} src={bar.art} alt="" draggable="false" />{/if}<span class="tint" data-tint data-answer={answer.steps}></span></span>
    </button>
  {/each}
</div>

<style>
  .bars { --corner-in: var(--outer-corner, var(--radius)); display: flex; align-items: end; gap: var(--space-tight); height: var(--height-rows); }
  .lying { height: var(--size-control); --corner: var(--corner-in); --side: var(--size-control); background: var(--fill-quiet); }
  button { --much: 0; flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; justify-content: end; align-items: center; gap: var(--space-tight); padding: 0; border: 0; background: none; color: inherit; cursor: pointer; pointer-events: auto; }
  .bar { --corner: var(--corner-in); --side: var(--size-control-small); position: relative; display: block; width: 100%; background: var(--fill-quiet); height: max(var(--space-nest), calc(var(--much) * (100% - var(--space-edge)))); overflow: hidden; }
  .lying button { flex: var(--much) 0 var(--space-nest); }
  .lying .bar { height: 100%; }
  .tint { position: absolute; inset: 0; }
</style>
