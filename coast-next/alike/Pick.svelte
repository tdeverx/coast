<!-- What the two of you would watch tonight, large. -->
<script lang="ts">
  import { Button, Hero } from '../../coastal';
  import type { Evening } from './evening.svelte';
  import { heroOf, type Pair } from './taste.svelte';
  import Whose from './Whose.svelte';
  let { evening, pair, slides = false }: { evening: Evening; pair: Pair; /** With the slider on it. */ slides?: boolean } = $props();
  const first = $derived(evening.order[0]!);
</script>

<Hero titles={[heroOf(first.title, { path: evening.says, facts: [`You ${first.you}%`, `${pair.who} ${first.them}%`, first.title.kind === 'movie' ? 'Movie' : 'Show', 'New to both'], story: first.title.story })]}>
  {#snippet actions()}<Button material="clear" icon="play" label={`Watch it with ${pair.who}`} onclick={() => {}} /><Button bare material="none" icon="calendar" label="Plan an evening" onclick={() => {}} /><Button bare material="none" icon="bookmark" label="Keep for later" onclick={() => {}} />{#if slides}<Whose {evening} {pair} />{/if}{/snippet}
</Hero>
