<!-- Every page, as rows or as the grid. Not one of them says its own name. -->
<script lang="ts">
  import { Button, Card, Cutout, Hero, Page, Rank, Section, Segmented, Text } from '../../coastal';
  import * as pool from '../row-styles/pool';
  import Row from '../row-styles/Row.svelte';
  import Top from '../row-styles/Top.svelte';
  import type { PlaceId } from '../row-styles/styles';
  import { inPart, type Of } from '../see-all/data';
  import One from '../see-all/One.svelte';
  import Title from '../card/Title.svelte';
  import { heroOf } from '../search/brain/library';
  import Listings from './Listings.svelte';
  import { useCore, type At } from './core.svelte';
  import Grid from './Grid.svelte';
  import { dateOf, outOn, say, titleOf, today } from './data';
  let { at }: { at: At } = $props();
  const core = useCore(), { page } = $derived(at), title = $derived(at.title ? titleOf(at.title) : undefined);
  const all = $derived(core.whole[page] === 'all');
  const topOf = $derived<PlaceId | undefined>(page === 'for-you' || page === 'later' || page === 'studio' || page === 'person' ? page : undefined);
  const kind = $derived((core.kind[page] || 'all') as Of);
  /** What you follow in the next weeks, by its day. */
  const follows = $derived(Array.from({ length: 21 }, (_, i) => outOn(today + i, kind === 'all' ? '' : kind)).flat().slice(0, 18));
  const near = (day: number) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : say(day, day < today + 7 ? { weekday: 'long' } : { month: 'long' }));
  const genres = ['Fantasy', 'Animation', 'Comedy', 'Drama', 'Adventure', 'Family'].map((name, i) => ({ name, titles: pool.ofGenre(name, i * 3, 10) }));
  const lists = [{ name: 'For rainy days', titles: pool.pick(['practical-magic', 'lake-house', 'heartstopper', 'the-gilded-age', 'ratatouille', 'stardust', 'casper', 'two-weeks']) }, { name: 'With the whole family', titles: pool.ofGenre('Family', 4, 9) }, { name: 'One more episode', titles: pool.shows.slice(8, 18) }];
  const people = $derived([...pool.castOf('avengers-age-of-ultron')]);
  const crew = $derived(core.crew === 'crew');
</script>

{#snippet segments()}<Segmented label="Progress" options={core.parts} bind:value={() => core.part, (to) => { core.part = to as typeof core.part; }} />{/snippet}
{#snippet top()}{#if topOf}<Top on={topOf} />{/if}{/snippet}
{#snippet own()}{#if title}<Hero titles={[heroOf({ ...title, large: title.large ?? pool.wideOf(title) })]}>{#snippet actions()}<Button material="clear" icon="bookmark" label="Later" onclick={() => {}} />{/snippet}</Hero>{/if}{/snippet}
{#snippet wholes(these: typeof genres, to: 'genre' | 'list')}{#each these as { name, titles } (name)}
  {#snippet says()}<Cutout large text={name} art={pool.wideOf(titles.find(({ wide }) => wide) ?? titles[0]!)} onclick={() => core.go({ page: to })} />{/snippet}{#snippet end()}<Text quiet>{titles.length} titles</Text>{/snippet}
  <Section title={name} {says} {end} steps>{#each titles as one (one.id)}<Title title={pool.card(one, pool.factsOf(one))} caption />{/each}</Section>
{/each}{/snippet}

{#if page === 'guide'}<Listings />
{:else if page === 'title' && title}
  <Page hero={own}>
    {#if title.kind === 'show'}<Row of="episodes" look="middle" on="show" />{/if}
    <Section title="Cast and crew" href="#cast">{#each people as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={() => core.go({ page: 'person' })} />{/each}</Section>
    <Row of="trailers" look="wide" on="movie" />
    <Row of="cutout" look="like" on="for-you" />
  </Page>
{:else if page === 'for-you'}
  <Page hero={top}>
    <Section title="Progress" href="#progress" end={segments} shown={`${core.part} ${kind}`}>{#each inPart(core.part, kind).slice(0, 12) as one (one.title.id)}<One {one} />{/each}</Section>
    <Section title="Coming up" steps shown={kind}>{#each follows as { id, title, line, day }, i (id)}
      {#snippet it()}<Title title={pool.card(title, line)} caption />{/snippet}
      {#if follows[i - 1]?.day === day}{@render it()}{:else}<Rank place={dateOf(day).getUTCDate()} label={near(day)} art={pool.wideOf(title)}>{@render it()}</Rank>{/if}
    {/each}</Section>
    <Row of="cutout" look="like" on="for-you" /><Row of="large" look="worth" on="for-you" /><Row of="tickets" look="planned" on="upcoming" /><Row of="cards" look="line" on="for-you" /><Row of="cutout" look="season" on="upcoming" />
    <Row of="cutout" look="genre" on="for-you" /><Row of="cutout" look="before" on="upcoming" /><Row of="numbers" look="top" on="for-you" /><Row of="cards" look="larger" on="for-you" />
    <Row of="networks" look="networks" on="for-you" /><Row of="cutout" look="because" on="for-you" />
  </Page>
{:else if page === 'later'}<Page hero={top}><Row of="numbers" look="lengths" on="later" /><Row of="numbers" look="days" on="later" /><Row of="cutout" look="before" on="later" /></Page>
{:else if page === 'genres'}<Page>{@render wholes(genres, 'genre')}</Page>
{:else if page === 'lists'}<Page>{@render wholes(lists, 'list')}</Page>
{:else if page === 'progress'}<Page><Section title="Progress" alone list="cards" shown={`${core.part} ${kind}`}>{#each inPart(core.part, kind) as one (one.title.id)}<One {one} />{/each}</Section></Page>
{:else if page === 'cast'}<Page><Section title="Cast and crew" alone list="cards" shown={core.crew}>{#each crew ? pool.some(4, 6) : people as one (one.name)}<Card shape="circle" caption name={one.name} line={crew ? 'Crew' : (one as (typeof people)[number]).as} art={one.art} onclick={() => core.go({ page: 'person' })} />{/each}</Section></Page>
{:else if (page === 'genre' || page === 'studio' || page === 'person') && !all}
  <Page hero={topOf ? top : undefined}>
    {#if page === 'genre'}
      {@const mine = pool.ofGenre('Fantasy', 0, 60)}
      <Section title="Worth a look" size="large" steps>{#each mine.filter(({ wide }) => wide).slice(0, 5) as one (one.id)}<Title title={pool.card(one, pool.factsOf(one))} large />{/each}</Section>
      <Section title="New to you" steps>{#each mine.slice(5, 17) as one (one.id)}<Title title={pool.card(one, pool.factsOf(one))} caption />{/each}</Section>
      <Section title="Shows" steps>{#each mine.filter(({ kind }) => kind === 'show').slice(0, 12) as one (one.id)}<Title title={pool.card(one, String(one.year ?? ''))} kind="series" caption />{/each}</Section>
    {:else if page === 'studio'}<Row of="large" look="newest" on="studio" /><Row of="numbers" look="top" on="studio" /><Row of="numbers" look="decades" on="studio" />
    {:else}<Row of="cards" look="line" on="person" /><Row of="numbers" look="decades" on="person" />{/if}
  </Page>
{:else}<Page><Grid /></Page>{/if}
