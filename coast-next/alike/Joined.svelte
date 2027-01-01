<!-- You and a friend as one page, from what was liked of the seven: tonight for two on top, then one line. The most alike comes first, and the further down the less, from the same stars to worlds apart. Then the year, and at the foot the themes. -->
<script lang="ts">
  import { Page, Stop, Stops } from '../../coastal';
  import { Evening } from './evening.svelte';
  import Fights from './Fights.svelte';
  import First from './new/First.svelte';
  import Pull from './new/Pull.svelte';
  import Pick from './Pick.svelte';
  import type { Pair } from './taste.svelte';
  let { pair }: { pair: Pair } = $props();
  const evening = new Evening(() => pair);
</script>

{#snippet hero()}<Pick {evening} {pair} says="For both of you" />{/snippet}
<Page {hero}>
  <Stops label={`You and ${pair.who}, from the most alike to the farthest apart, then the year you had and your themes`} at="">
    <Fights {pair} closest />
    {#if pair.both.length}<Stop id="year" says="2026" by="top"><First {pair} part /></Stop>{/if}
    {#if pair.themes.length}<Stop id="themes" says="Themes" by="top"><Pull {pair} part /></Stop>{/if}
  </Stops>
</Page>
