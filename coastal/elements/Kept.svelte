<!--
  Something someone keeps up, like nights in a row, as the large number of a list: a picture shows through it, with a mark for every time under it and what it is.
  It says how far they once came, and never less. What is missed takes nothing away.
-->
<script lang="ts">
  import Cutout from './Cutout.svelte';
  import Heads from './Heads.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { many, name, line, art, faces = [], marks = true }: {
    /** How many times, at its best. Hand it the longest run there was, not the one that is going on, so it only ever grows. */
    many: number;
    /** What is kept up. */
    name: string;
    /** When it was, or something good about it. Never what is about to be lost. */
    line?: string;
    /** What shows through the number. */
    art: string;
    /** Who it is kept up with. */
    faces?: Face[];
    /** A mark for every time under the number. Without them it is only how much, like stars that were given. */
    marks?: boolean;
  } = $props();
  const here = useNearby();
  /** by hand: more marks than this are too narrow to see one by one, and then there are none */
  const MOST = 60;
</script>

<div class="kept" {@attach here.watch}>
  <div class="number"><Cutout as="number" text={String(many)} {art} aside={here.aside} /></div>
  {#if marks && many <= MOST}<div class="marks">{#each { length: many }, i (i)}<span class="mark"></span>{/each}</div>{/if}
  <div class="under">{#if faces.length}<Heads {faces} />{/if}<span class="words"><Text lines={1}>{name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</span></div>
</div>

<style>
  .kept { flex: none; text-align: start; display: grid; gap: var(--space-nest); margin-inline-end: var(--space-edge); }
  .number { height: var(--outer-card, var(--size-card)); }
  .marks { display: flex; gap: var(--space-tight); }
  .mark { flex: 1; height: var(--space-tight); border-radius: var(--radius-round); background: var(--ink); }
  .under { display: flex; align-items: center; gap: var(--space-nest); min-height: var(--size-control); }
  .words { display: grid; }
</style>
