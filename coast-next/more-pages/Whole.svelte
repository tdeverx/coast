<!-- The whole of a row on the page of a title: `cast` is everyone in it, `alike` what is like it, a row for each reason. Its name is cut out of its own picture and leads back. -->
<script lang="ts">
  import { Card, Cutout, Page, Section, Segmented, Text } from '../../coastal';
  import { cast, crew, like, likes, whole, wide } from './data';
  import type { Does } from './ideas';
  import Posters from './Posters.svelte';
  let { as = 'cast', does }: { as?: 'cast' | 'alike'; does: Does } = $props();
  let part = $state('cast');
  /** One row for each way it can be alike, and none that would stand empty (Taylor, 27 December: "15, split into rows"). */
  const rows = [{ name: 'Same feeling', all: likes.feeling }, { name: 'Same people', all: likes.people }, { name: 'Same makers', all: likes.world }, { name: 'From the same years', all: likes.years }, { name: 'Not in your library yet', all: likes.away }].filter(({ all }) => all.length);
  const people = (which: string) => (which === 'crew' ? crew : cast);
</script>

{#if as === 'cast'}
  {#snippet says()}<Text role="title">Everyone in</Text><Cutout text={whole.title.name} art={wide(whole.title)} onclick={() => does.open(whole.title.id)} />{/snippet}
  {#snippet end()}<Segmented label="Who" options={[{ value: 'cast', label: `Cast, ${cast.length}` }, { value: 'crew', label: `Crew, ${crew.length}` }]} bind:value={part} />{/snippet}
  <Page><Section title={`Everyone in ${whole.title.name}`} {says} {end} list="cards" shown={part}>{#snippet children(which)}{#each people(which) as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={() => does.person(name)} />{/each}{/snippet}</Section></Page>
{:else}
  {#snippet says()}<Text role="title">More like</Text><Cutout text={like.name} art={wide(like)} onclick={() => does.open(like.id)} />{/snippet}
  <Page>
    <Section title={`More like ${like.name}`} {says} size="large" steps><Posters all={likes.all.slice(0, 12)} {does} /></Section>
    {#each rows as { name, all } (name)}<Section title={name} steps><Posters {all} {does} /></Section>{/each}
  </Page>
{/if}
