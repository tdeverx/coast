<!-- You and a friend as one page, from what was liked of the seven: tonight for two on top, then one line. The most alike comes first, and the further down the less: so in the themes, and then from the same stars to worlds apart. It ends with the year. -->
<script lang="ts">
  import { Page, Section, Stop, Stops, screen } from '../../coastal';
  import { Evening } from './evening.svelte';
  import Fights from './Fights.svelte';
  import First from './new/First.svelte';
  import Pull from './new/Pull.svelte';
  import Pick from './Pick.svelte';
  import Whose from './Whose.svelte';
  import type { Pair } from './taste.svelte';
  let { pair }: { pair: Pair } = $props();
  const evening = new Evening(() => pair);
</script>

{#snippet hero()}<Pick {evening} {pair} slides={!screen.phone} />{/snippet}
<Page {hero}>
  {#if screen.phone}<Section title="Whose evening it is" alone list="whole"><Whose {evening} {pair} /></Section>{/if}
  <Stops label={`You and ${pair.who}, from the most alike to the farthest apart, and the year you had`} at="">
    {#if pair.themes.length}<Stop id="themes" says="Themes" by="top"><Pull {pair} part /></Stop>{/if}
    <Fights {pair} closest />
    {#if pair.both.length}<Stop id="year" says="2026" by="top"><First {pair} part /></Stop>{/if}
  </Stops>
</Page>
