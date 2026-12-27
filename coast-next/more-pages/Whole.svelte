<!-- The whole of a row on the page of a title: `cast` is everyone in it, `alike` what is like it, a row for each reason. Its name is cut out of its own picture and leads back. -->
<script lang="ts">
  import { Card, Cutout, Heads, Page, Rank, Section, Segmented, Text, World } from '../../coastal';
  import { around, cast, crew, june, like, likes, maker, mira, rowan, shared, shares, whole, wide } from './data';
  import type { Does } from './ideas';
  import Posters from './Posters.svelte';
  let { as = 'cast', does }: { as?: 'cast' | 'alike'; does: Does } = $props();
  let part = $state('cast');
  // A row for each way it can be alike, and each says how by what stands in it (Taylor, 27 December: "15, split into rows", "give 15 rows a lil more love").
  const makes = [...maker.titles, ...likes.all].map(({ tall }) => tall!).slice(0, 6);
  const people = (which: string) => (which === 'crew' ? crew : cast);
</script>

{#if as === 'cast'}
  {#snippet says()}<Text role="title">Everyone in</Text><Cutout text={whole.title.name} art={wide(whole.title)} onclick={() => does.open(whole.title.id)} />{/snippet}
  {#snippet end()}<Segmented label="Who" options={[{ value: 'cast', label: `Cast, ${cast.length}` }, { value: 'crew', label: `Crew, ${crew.length}` }]} bind:value={part} />{/snippet}
  <Page><Section title={`Everyone in ${whole.title.name}`} {says} {end} list="cards" shown={part}>{#snippet children(which)}{#each people(which) as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={() => does.person(name)} />{/each}{/snippet}</Section></Page>
{:else}
  {#snippet says()}<Text role="title">More like</Text><Cutout text={like.name} art={wide(like)} onclick={() => does.open(like.id)} />{/snippet}
  {#snippet feels()}<Text role="title">When you want</Text><Cutout text="clever and warm" art={wide(like)} />{/snippet}
  {#snippet friends()}<Heads faces={[june, rowan, mira.face]} /><Text role="title">Friends also love</Text>{/snippet}
  <Page>
    <Section title={`More like ${like.name}`} {says} size="large" steps><Posters all={likes.all.slice(0, 10)} {does} line={shares} /></Section>
    <Section title="When you want clever and warm" says={feels} steps><Posters all={likes.feeling} {does} /></Section>
    <Section title="Same people" steps>{#each shared as { name, as, art, titles } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={() => does.person(name)} />{#each titles as { title, as } (title.id)}<Posters all={[title]} {does} line={() => as} />{/each}{/each}</Section>
    <Section title="Friends also love" says={friends} steps><Posters all={likes.all.slice(10)} {does} /></Section>
    <Section title="Same makers" steps><World as="wall" name={maker.name} line={`${maker.titles.length} more`} arts={makes} onclick={() => does.go(16)} /><Posters all={maker.titles} {does} line={({ year }) => String(year ?? '')} /></Section>
    <Section title="From the same years" steps>{#each around as { year, titles } (year)}{#each titles as one, i (one.id)}{#snippet card()}<Posters all={[one]} {does} />{/snippet}{#if i}{@render card()}{:else}<Rank place={`’${String(year).slice(2)}`} art={wide(one)}>{@render card()}</Rank>{/if}{/each}{/each}</Section>
    <Section title="Not in your library yet" steps><Posters all={likes.away} {does} line={({ year }) => String(year ?? '')} /></Section>
  </Page>
{/if}
