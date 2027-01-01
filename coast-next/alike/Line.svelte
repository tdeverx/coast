<!-- 2. Everything you both gave stars, on one line from the farthest apart to the same five. -->
<script lang="ts">
  import { Hero, Page, Stops } from '../../coastal';
  import Fights from './Fights.svelte';
  import type { Pair } from './taste.svelte';
  let { pair }: { pair: Pair } = $props();
  const same = $derived(pair.both.filter(({ apart }) => !apart).length);
</script>

{#snippet hero()}<Hero titles={[{ id: pair.who, name: `You and ${pair.who}`, face: pair.face, wall: pair.both.map(({ tall }) => tall), facts: [pair.alike === undefined ? 'Too little in common to say how alike' : `${pair.alike}% alike`, `${pair.both.length} you both gave stars`, same ? `${same} exactly the same` : ''].filter(Boolean), story: 'It starts with what you would fight about and ends with what you both love.' }]} />{/snippet}
<Page {hero}>
  <Stops label={`You and ${pair.who}, from the farthest apart to the same`} at="">
    <Fights {pair} />
  </Stops>
</Page>
