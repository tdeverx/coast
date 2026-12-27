<!-- Something someone keeps up, as the same number with a picture through it that a list has, a mark for every time, and what it is. -->
<script lang="ts">
  import { Cutout, Heads, Text, useNearby } from './kit';
  let { many, name, line, art, faces = [] }: { many: number; name: string; line: string; art: string; faces?: { name: string; art?: string }[] } = $props();
  const here = useNearby();
</script>
<div class="runs" {@attach here.watch}>
  <div class="number"><Cutout as="number" text={String(many)} {art} aside={here.aside} /></div>
  <div class="marks">{#each { length: many }, i (i)}<span class="mark"></span>{/each}</div>
  <div class="under">{#if faces.length}<Heads {faces} />{/if}<span class="words"><Text lines={1}>{name}</Text><Text role="small" quiet lines={1}>{line}</Text></span></div>
</div>
<style>
  .runs { flex: none; display: grid; gap: var(--space-nest); margin-inline-end: var(--space-edge); }
  .number { height: var(--outer-card, var(--size-card)); }
  .marks { display: flex; gap: var(--space-tight); }
  .mark { flex: 1; height: var(--space-tight); border-radius: var(--radius-round); background: var(--ink); }
  .under { display: flex; align-items: center; gap: var(--space-nest); min-height: var(--size-control); }
  .words { display: grid; }
</style>
