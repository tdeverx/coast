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
  import Collection from './Collection.svelte';
  import Game from './Game.svelte';
  import Grid from './Grid.svelte';
  import { going, type Kind } from './media';
  import Medium from './Medium.svelte';
  import More from './More.svelte';
  import Music from './Music.svelte';
  import Reads from './Reads.svelte';
  import type { Any } from './rows';
  import Work from './Work.svelte';
  import { dateOf, outOn, say, titleOf, today } from './data';
  let { at }: { at: At } = $props();
  const core = useCore(), { page } = $derived(at), title = $derived(at.page === 'title' && at.id ? titleOf(at.id) : undefined);
  const all = $derived(core.whole[page] === 'all');
  const topOf = $derived<PlaceId | undefined>(page === 'for-you' || page === 'later' || page === 'studio' || page === 'person' ? page : undefined);
  /** What all of this page is about. What is read, played or heard has rows of its own under it. */
  const set = $derived(page === 'for-you' || page === 'discover' || page === 'later' || page === 'progress' ? core.kindNow : ''), other = $derived(['album', 'book', 'comic', 'game'].includes(set)), kind = $derived((other ? 'all' : set || 'all') as Of);
  const medium = $derived(({ music: 'album', books: 'book', comics: 'comic', games: 'game' } as Record<string, Kind>)[page]);
  /** What you follow in the next weeks, by its day. */
  const follows = $derived(Array.from({ length: 21 }, (_, i) => outOn(today + i, kind === 'all' ? '' : kind)).flat().slice(0, 18));
  const near = (day: number) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : say(day, day < today + 7 ? { weekday: 'long' } : { month: 'long' }));
  const about = $derived(at.id ?? 'Fantasy');
  const genres = ['Fantasy', 'Animation', 'Comedy', 'Drama', 'Adventure', 'Family'].map((name, i) => ({ name, titles: pool.ofGenre(name, i * 3, 10) }));
  const lists = [{ name: 'For rainy days', titles: pool.pick(['practical-magic', 'lake-house', 'heartstopper', 'the-gilded-age', 'ratatouille', 'stardust', 'casper', 'two-weeks']) }, { name: 'With the whole family', titles: pool.ofGenre('Family', 4, 9) }, { name: 'One more episode', titles: pool.shows.slice(8, 18) }];
  const people = $derived([...pool.castOf('avengers-age-of-ultron')]);
  const crew = $derived(core.crew === 'crew');
</script>

{#snippet segments()}<Segmented label="Progress" options={core.parts} bind:value={() => core.partNow, (to) => { core.part = to as typeof core.part; }} />{/snippet}
{#snippet top()}{#if topOf}<Top on={topOf} />{/if}{/snippet}
{#snippet fresh()}{@const title = pool.one('stardust', 7)}<Hero titles={[{ ...heroOf({ ...title, large: title.large ?? pool.wideOf(title) }), note: 'New to you' }]}>{#snippet actions()}<Button material="clear" icon="info" label="Learn more" onclick={() => core.open(title.id)} />{/snippet}</Hero>{/snippet}
{#snippet own()}{#if title}<Hero titles={[heroOf({ ...title, large: title.large ?? pool.wideOf(title) })]}>{#snippet actions()}<Button material="clear" icon="bookmark" label="Later" onclick={() => {}} />{/snippet}</Hero>{/if}{/snippet}
{#snippet wholes(these: typeof genres, to: 'genre' | 'list')}{#each these as { name, titles } (name)}
  {#snippet says()}<Cutout large text={name} art={pool.wideOf(titles.find(({ wide }) => wide) ?? titles[0]!)} onclick={() => core.go(to === 'genre' ? { page: to, id: name } : { page: to })} />{/snippet}{#snippet end()}<Text quiet>{titles.length} titles</Text>{/snippet}
  <Section title={name} {says} {end} steps>{#each titles as one (one.id)}<Title title={pool.card(one, pool.factsOf(one))} caption />{/each}</Section>
{/each}{/snippet}

{#snippet goes(few?: number)}{#if core.goes}{#each going[core.goes][core.partNow as 'continue'] as work (work.id)}<Work {work} />{/each}{:else}{#each inPart(core.partNow, kind).slice(0, few) as one (one.title.id)}<One {one} />{/each}{/if}{/snippet}

{#if page === 'guide'}<Listings />
{:else if page === 'album' || page === 'artist'}<Music as={page} id={at.id} />
{:else if page === 'book' || page === 'comic'}<Reads as={page} id={at.id} />
{:else if page === 'game' || page === 'prizes'}<Game as={page} id={at.id} />
{:else if page === 'collection'}<Collection id={at.id} />
{:else if medium && !all}<Medium kind={medium} {segments} />
{:else if page === 'title' && title}
  <Page hero={own}>
    {#if title.kind === 'show'}<Row of="episodes" look="middle" on="show" />{/if}
    <Section title="Cast and crew" href="#cast">{#each people as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={() => core.go({ page: 'person' })} />{/each}</Section>
    {#if title.kind === 'movie'}<Row of="collections" look="decks" on="collection" />{/if}
    <Row of="trailers" look="wide" on="movie" />
    <Row of="cutout" look="like" on="for-you" />
  </Page>
{:else if page === 'for-you'}
  <Page hero={top}>
    {#if set !== 'album'}<Section title="Progress" href={set ? `#progress-${set}` : '#progress'} end={segments} shown={`${core.partNow} ${set}`}>{@render goes(12)}</Section>{/if}
    {#if !other}<Section title="Coming up" steps shown={kind}>{#each follows as { id, title, line, day }, i (id)}
      {#snippet it()}<Title title={pool.card(title, line)} caption />{/snippet}
      {#if follows[i - 1]?.day === day}{@render it()}{:else}<Rank place={dateOf(day).getUTCDate()} label={near(day)} art={pool.wideOf(title)}>{@render it()}</Rank>{/if}
    {/each}</Section>{/if}
    {#if !set}<Row of="cutout" look="like" on="for-you" /><Row of="large" look="worth" on="for-you" /><Row of="tickets" look="planned" on="upcoming" /><Row of="cards" look="line" on="for-you" /><Row of="cutout" look="season" on="upcoming" />
    <Row of="cutout" look="genre" on="for-you" /><Row of="cutout" look="before" on="upcoming" /><Row of="numbers" look="top" on="for-you" /><Row of="cards" look="larger" on="for-you" />
    <Row of="networks" look="networks" on="for-you" /><Row of="cutout" look="because" on="for-you" />{/if}
    <More kind={set as Any} />
  </Page>
{:else if page === 'discover'}
  <Page hero={fresh}>
    {#if !set}<Row of="numbers" look="top" on="for-you" /><Row of="networks" look="studios" on="for-you" />{/if}
    <More kind={set as Any} focus="discover" />
  </Page>
{:else if page === 'later'}
  <Page hero={top}>
    {#if !set || set === 'movie'}<Row of="numbers" look="lengths" on="later" />{/if}{#if !set}<Row of="numbers" look="days" on="later" /><Row of="cutout" look="before" on="later" />{/if}
    <More kind={set as Any} focus="later" />
  </Page>
{:else if page === 'genres'}<Page>{@render wholes(genres, 'genre')}</Page>
{:else if page === 'lists'}<Page>{@render wholes(lists, 'list')}</Page>
{:else if page === 'progress'}<Page><Section title="Progress" alone list="cards" shown={`${core.partNow} ${set}`}>{@render goes()}</Section></Page>
{:else if page === 'cast'}<Page><Section title="Cast and crew" alone list="cards" shown={core.crew}>{#each crew ? pool.some(4, 6) : people as one (one.name)}<Card shape="circle" caption name={one.name} line={crew ? 'Crew' : (one as (typeof people)[number]).as} art={one.art} onclick={() => core.go({ page: 'person' })} />{/each}</Section></Page>
{:else if (page === 'genre' || page === 'studio' || page === 'person') && !all}
  <Page hero={topOf ? top : undefined}>
    {#if page === 'genre'}
      {@const mine = pool.ofGenre(about, 0, 60)}
      <Section title="Worth a look" size="large" steps>{#each mine.filter(({ wide }) => wide).slice(0, 5) as one (one.id)}<Title title={pool.card(one, pool.factsOf(one))} large />{/each}</Section>
      <Section title="New to you" steps>{#each mine.slice(5, 17) as one (one.id)}<Title title={pool.card(one, pool.factsOf(one))} caption />{/each}</Section>
      <Section title="Shows" steps>{#each mine.filter(({ kind }) => kind === 'show').slice(0, 12) as one (one.id)}<Title title={pool.card(one, String(one.year ?? ''))} kind="series" caption />{/each}</Section>
    {:else if page === 'studio'}<Row of="large" look="newest" on="studio" /><Row of="numbers" look="top" on="studio" /><Row of="numbers" look="decades" on="studio" />
    {:else}<Row of="cards" look="line" on="person" /><Row of="numbers" look="decades" on="person" />{/if}
  </Page>
{:else}<Page><Grid /></Page>{/if}
