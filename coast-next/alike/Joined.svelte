<!-- You and a friend as one page, from what was liked of the seven: tonight for two on top, then one line. It starts with what pulls you apart, goes from what you would fight about to what you both love, and ends with the year. -->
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
  <Stops label={`You and ${pair.who}, from what pulls you apart to the year you had`} at="">
    {#if pair.themes.length}<Stop id="themes" says="Themes" by="top"><Pull {pair} part /></Stop>{/if}
    <Fights {pair} />
    {#if pair.both.length}<Stop id="year" says="2026" passed by="top"><First {pair} part /></Stop>{/if}
  </Stops>
</Page>
