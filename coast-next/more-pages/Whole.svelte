<!-- The whole of a row on the page of a title: `cast` is everyone in it, `alike` everything like it. Its name is cut out of its own picture and leads back. -->
<script lang="ts">
  import { Card, Cutout, Page, Section, Segmented, Text } from '../../coastal';
  import { cast, crew, like, likes, whole, wide } from './data';
  import type { Does } from './ideas';
  import Posters from './Posters.svelte';
  let { as = 'cast', does }: { as?: 'cast' | 'alike'; does: Does } = $props();
  let part = $state('cast'), way = $state<keyof typeof likes>('all');
  const people = (which: string) => (which === 'crew' ? crew : cast);
</script>

{#if as === 'cast'}
  {#snippet says()}<Text role="title">Everyone in</Text><Cutout text={whole.title.name} art={wide(whole.title)} onclick={() => does.open(whole.title.id)} />{/snippet}
  {#snippet end()}<Segmented label="Who" options={[{ value: 'cast', label: `Cast, ${cast.length}` }, { value: 'crew', label: `Crew, ${crew.length}` }]} bind:value={part} />{/snippet}
  <Page><Section title={`Everyone in ${whole.title.name}`} {says} {end} list="cards" shown={part}>{#snippet children(which)}{#each people(which) as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={() => does.person(name)} />{/each}{/snippet}</Section></Page>
{:else}
  {#snippet says()}<Text role="title">More like</Text><Cutout text={like.name} art={wide(like)} onclick={() => does.open(like.id)} />{/snippet}
  {#snippet end()}<Segmented label="What is alike" options={[{ value: 'all', label: 'All of it' }, { value: 'feeling', label: 'Same feeling' }, { value: 'people', label: 'Same people' }, { value: 'world', label: 'Same makers' }]} bind:value={way} />{/snippet}
  <Page><Section title={`More like ${like.name}`} {says} {end} list="cards" shown={way}>{#snippet children(which)}<Posters all={likes[which as keyof typeof likes]} {does} />{/snippet}</Section></Page>
{/if}
