<!-- The top of a title's page, as it is in Coast today. -->
<script lang="ts">
  import { Button, Hero } from '../../coastal';
  import { heroOf, mine, placesOf, shortWords, wordsOf, type Inside } from './data.svelte';
  let { inside, covered = false }: { inside: Inside; covered?: boolean } = $props();
  const now = $derived(placesOf(inside)[mine.at(inside)]!);
</script>
<Hero titles={[heroOf(inside)]} {covered}>{#snippet actions()}<Button icon={wordsOf(inside).icon} label="{mine.state(now.part) === 'half' ? wordsOf(inside).go : wordsOf(inside).play} {inside.groups.length > 1 && inside.kind === 'show' ? shortWords(inside, now) : `${inside.one} ${now.part.n}`}" onclick={() => {}} /><Button bare material="none" icon="bookmark" label="Save for later" onclick={() => {}} />{/snippet}</Hero>
