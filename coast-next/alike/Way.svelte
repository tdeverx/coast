<!-- How someone gets there: the top of a friend's profile as it is today, where how alike you are is now something to press. -->
<script lang="ts">
  import { Button, Hero, Page, Section } from '../../coastal';
  import { app } from './app.svelte';
  import Of from './Of.svelte';
  import type { Pair } from './taste.svelte';
  let { pair }: { pair: Pair } = $props();
  const both = $derived(pair.both.filter(({ you, them }) => you >= 4.5 && them >= 4.5)), posters = $derived([...pair.both.filter(({ them }) => them >= 4.5), ...pair.onlyThem].map(({ tall }) => tall));
  const open = () => app.go('joined');
</script>

{#snippet hero()}
  <Hero titles={[{ id: pair.who, name: pair.who, face: pair.face, wall: posters, facts: [{ label: pair.alike === undefined ? `${pair.both.length} in common` : `${pair.alike}% alike`, onclick: open }, 'Friends since March 2025'] }]}>
    {#snippet actions()}<Button material="clear" icon="chat" label="Say hello" onclick={() => {}} /><Button bare material="none" icon="friends" label={`You and ${pair.who}`} onclick={open} />{/snippet}
  </Hero>
{/snippet}
<Page {hero}>
  {#if both.length}<Section title={`You and ${pair.who} both love`}>{#each both as title (title.id)}<Of of={title} line={`You ${title.you}, ${pair.who} ${title.them}`} />{/each}</Section>{/if}
  {#if pair.onlyThem.length}<Section title={`${pair.who} loves, new to you`}>{#each pair.onlyThem as title (title.id)}<Of of={title} line={`${title.stars[pair.who]} stars`} />{/each}</Section>{/if}
</Page>
