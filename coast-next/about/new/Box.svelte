<!-- Concept piece, not in the kit: 5. The back of the box: a still from it, the story and the small print, on its own artwork out of focus. -->
<script lang="ts">
  import { Blurred, Text } from '../../../coastal';
  import type { About } from '../facts';
  import Facts from './Facts.svelte';
  let { about, art }: { about: About; art: string } = $props();
</script>

<div class="box" class:bare={!art} data-corner>
  {#if art}<Blurred {art} />{/if}<i></i>
  <div class="in">
    {#if art}<div class="still" data-corner><img data-cover="out" src={art} alt="" /></div>{/if}
    <div class="says"><Text as="p" role="title" long>{about.story}</Text><Facts facts={about.facts} /></div>
  </div>
</div>

<style>
  .box { --corner: var(--radius); --side: var(--size-card); position: relative; overflow: hidden; isolation: isolate; }
  .bare { background: var(--fill-quiet); }
  .bare i { display: none; }
  i { position: absolute; inset: 0; background: var(--fill-shade); }
  .in { position: relative; display: flex; flex-wrap: wrap; gap: var(--space-edge); padding: var(--space-nest); }
  /* Concentric: the corner of the box without the gap between them. */
  .still { --corner: calc(var(--radius) - var(--space-nest)); --side: var(--size-card); position: relative; overflow: hidden; flex: 1 1 var(--size-panel); aspect-ratio: var(--shape-wide); }
  .says { flex: 1 1 var(--size-panel); display: flex; flex-direction: column; justify-content: space-between; gap: var(--space-edge); padding: var(--space-gap); }
</style>
