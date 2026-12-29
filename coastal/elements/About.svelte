<!--
  What there is to know about something, in one panel: its story, a sentence under that, and a small square for everything that is always true of it.
  With `art` it stands on its own colours beside a still. Its squares always fill their rows, however many there are.
-->
<script lang="ts">
  import Blurred from '../materials/Blurred.svelte';
  import Swap from '../materials/Swap.svelte';
  import { acrossOf, isBroad, spansOf, type FactContent, type SaidPart } from './about';
  import FactTile from './FactTile.svelte';
  import SaidName from './SaidName.svelte';
  import Text from './Text.svelte';
  let { id = '', story, said = [], facts = [], art }: {
    /** What it is about. Another one comes into focus in its place. */
    id?: string;
    /** All of it, however long. */
    story?: string;
    /** One or more sentences under it, in parts: a string is what holds the names together, and a name can lead somewhere. */
    said?: SaidPart[];
    /** What is always true of it, each in a square. */
    facts?: FactContent[];
    /** A wide picture of it. Left out, or when it does not load, the panel is plain. */
    art?: string;
  } = $props();
  let lost = $state<string>();
  const shown = $derived(art === lost ? undefined : art), broad = $derived(facts.map(isBroad)), across = $derived(acrossOf(broad, !!shown));
  // by hand: three beside each other where the words have a line to themselves
  const spans = $derived({ few: spansOf(broad, 3), beside: spansOf(broad, across) }), words = $derived(!!story || said.length > 0);
</script>

<div class="about" data-corner>
  {#if shown}<Blurred art={shown} /><i></i>{/if}
  <div class="in" class:pictured={!!shown}>
    {#if shown}<div class="still" data-corner><img data-cover="out" src={shown} alt="" draggable="false" onerror={() => { lost = shown; }} /></div>{/if}
    {#if words}<div class="says">
      {#if story}<Swap {id} what={story}>{#snippet children(story)}<Text as="p" role="title" long={!!shown || !facts.length}>{story}</Text>{/snippet}</Swap>{/if}
      {#if said.length}<Text as="p" long>{#each said as part, i (i)}{#if typeof part === 'string'}<Text inline quiet>{part}</Text>{:else}<SaidName {...part} />{/if}{/each}</Text>{/if}
    </div>{/if}
    {#if facts.length}<div class="facts" data-across={across}>{#each facts as fact, i (`${fact.label} ${fact.value ?? ''}`)}<div class="place" data-few={spans.few[i]} data-beside-words={spans.beside[i]}><FactTile {...fact} fills /></div>{/each}</div>{/if}
  </div>
</div>

<style>
  .about { --corner: var(--radius); --side: var(--size-card); container-type: inline-size; position: relative; overflow: hidden; isolation: isolate; background: var(--fill-quiet); color: var(--ink); text-align: start; }
  i { position: absolute; inset: 0; background: var(--fill-shade); }
  /* Concentric: the corner of the panel without the gap between them. */
  .in { --outer-corner: calc(var(--radius) - var(--space-nest)); position: relative; display: flex; flex-direction: column; gap: var(--space-nest); margin: var(--space-nest); }
  .still { --corner: var(--outer-corner); position: relative; flex: none; height: var(--size-card); overflow: hidden; }
  .says { min-width: 0; display: flex; flex-direction: column; justify-content: space-between; gap: var(--space-gap); margin: var(--space-gap); text-wrap: pretty; }
  /* by hand: three squares, with the gap round all of them */
  .facts { --outer-room: var(--space-nest); flex: none; display: grid; gap: var(--space-nest); grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: calc((100cqw - 4 * var(--space-nest)) / 3); }
  [data-few='2'] { grid-column: span 2; }
  [data-few='3'] { grid-column: span 3; }
  /* by hand: from here on a third of it is more than a square needs */
  @container (min-width: 500px) { .facts { --outer-room: var(--space-gap); grid-auto-rows: var(--size-dial); } }
  /* by hand: the words have room beside three squares, and the still lies over both */
  @container (min-width: 860px) {
    .in { flex-flow: row wrap; }
    .still { flex: 1 0 100%; }
    .says { flex: 1 1 0; }
    .facts { grid-template-columns: repeat(3, var(--size-dial)); align-content: start; }
  }
  /* by hand: all of it beside each other. The still is as high as the squares or the words, whichever is more */
  @container (min-width: 1160px) {
    .in { flex-wrap: nowrap; }
    .still { flex: 1 1 0; height: auto; min-height: var(--size-card); }
    [data-across='1'] { grid-template-columns: var(--size-dial); }
    [data-across='2'] { grid-template-columns: repeat(2, var(--size-dial)); }
    [data-across='4'] { grid-template-columns: repeat(4, var(--size-dial)); }
    [data-across='5'] { grid-template-columns: repeat(5, var(--size-dial)); }
    [data-beside-words='1'] { grid-column: span 1; }
    [data-beside-words='2'] { grid-column: span 2; }
    [data-beside-words='3'] { grid-column: span 3; }
    [data-beside-words='4'] { grid-column: span 4; }
  }
</style>
