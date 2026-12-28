<!-- Every page, as rows or as the grid. Not one of them says its own name. -->
<script lang="ts">
  import { Button, Card, Cutout, Hero, Page, Rank, Section, Segmented, Text } from '../../coastal';
  import * as pool from '../row-styles/pool';
  import Row from '../row-styles/Row.svelte';
  import Top from '../row-styles/Top.svelte';
  import type { PlaceId } from '../row-styles/styles';
  import { inPart } from '../see-all/data';
  import One from '../see-all/One.svelte';
  import Title from '../card/Title.svelte';
  import { heroOf } from '../search/brain/library';
  import Listings from './Listings.svelte';
  import { useCore, type At } from './core.svelte';
  import Collection from './Collection.svelte';
  import Game from './Game.svelte';
  import Grid from './Grid.svelte';
  import { houseOf } from './houses';
  import { idOf } from './library';
  import { lists as made } from './lists';
  import { going } from './media';
  import Medium from './Medium.svelte';
  import More from './More.svelte';
  import Places from './Places.svelte';
  import Music from './Music.svelte';
  import Reads from './Reads.svelte';
  import Screen from './Screen.svelte';
  import Work from './Work.svelte';
  import Automation from '../automations/One.svelte';
  import Friends from '../company/Friends.svelte';
  import Profile from '../company/Profile.svelte';
  import Woven from '../company/Woven.svelte';
  import { dateOf, outOn, say, titleOf, today } from './data';
  let { at }: { at: At } = $props();
  const core = useCore(), { page } = $derived(at), title = $derived(at.page === 'title' && at.id ? titleOf(at.id) : undefined);
  const house = $derived(page === 'studio' ? houseOf(at.id) : undefined), on = $derived(house?.kind === 'Network' ? 'network' as const : 'studio' as const);
  const topOf = $derived<PlaceId | undefined>(page === 'for-you' ? 'later' : page === 'studio' ? on : page === 'person' ? page : undefined);
  /** What you follow in the next weeks, by its day. */
  const follows = $derived(Array.from({ length: 21 }, (_, i) => outOn(today + i, '')).flat().slice(0, 18));
  const near = (day: number) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : say(day, day < today + 7 ? { weekday: 'long' } : { month: 'long' }));
  const about = $derived(at.id ?? 'Fantasy');
  const people = $derived([...pool.castOf('avengers-age-of-ultron')]);
</script>

{#snippet segments()}<Segmented label="Progress" options={core.parts} bind:value={() => core.partNow, (to) => { core.part = to as typeof core.part; }} />{/snippet}
{#snippet top()}{#if house && !house.told}<Hero titles={[{ id: house.name, name: house.name, wall: house.titles.map(pool.tallOf), facts: [house.kind] }]} />{:else if topOf}<Top on={topOf} />{/if}{/snippet}
{#snippet own()}{#if title}<Hero titles={[heroOf({ ...title, large: title.large ?? pool.wideOf(title) })]}>{#snippet actions()}<Button material="clear" icon="bookmark" label="Later" onclick={() => {}} />{/snippet}</Hero>{/if}{/snippet}


{#if page === 'guide'}<Listings />
{:else if page === 'friends'}<Friends />
{:else if page === 'profile'}<Profile name={at.id} />
{:else if page === 'album' || page === 'artist'}<Music as={page} id={at.id} />
{:else if page === 'book' || page === 'comic'}<Reads as={page} id={at.id} />
{:else if page === 'game' || page === 'prizes'}<Game as={page} id={at.id} />
{:else if page === 'collection'}<Collection id={at.id} />
{:else if page === 'automation'}{@const { hub } = core.backstage}{@const one = hub.running.automations.one(at.id!)}{#if one}<Automation {hub} {one} drawn automations={hub.running.automations} onback={core.back} onopen={(id) => core.go({ page, id })} />{/if}
{:else if page === 'discover'}<Medium kind={core.kindNow || 'movie'} {segments} />
{:else if page === 'title' && title}
  <Page hero={own}>
    {#if title.kind === 'show'}<Row of="episodes" look="middle" on="show" />{/if}
    {#if core.take === 4}<Woven part="said" {title} />{/if}
    <Section title="Cast and crew" href={`#library-${idOf({ part: 'person', from: `cast:${title.id}` })}`}>{#each people as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={() => core.go({ page: 'person' })} />{/each}</Section>
    {#if title.kind === 'movie'}<Row of="collections" look="decks" on="collection" />{/if}
    <Row of="trailers" look="wide" on="movie" />
    <Row of="cutout" look="like" on="for-you" />
  </Page>
{:else if page === 'for-you'}
  <Page hero={top}>
    <Section title="Progress" href={`#library-${idOf({ from: core.partNow })}`} end={segments} shown={core.partNow}>{#each inPart(core.partNow).slice(0, 12) as one (one.title.id)}<One {one} />{/each}</Section>
    {#if core.take === 4}<Woven part="now" />{/if}
    <Places />
    <Section title="Coming up" href="#guide" steps>{#each follows as { id, title, line, day }, i (id)}
      {#snippet it()}<Title title={pool.card(title, line)} caption />{/snippet}
      {#if follows[i - 1]?.day === day}{@render it()}{:else}<Rank place={dateOf(day).getUTCDate()} label={near(day)} art={pool.wideOf(title)}>{@render it()}</Rank>{/if}
    {/each}</Section>
    {#if core.take === 4}<Woven part="plans" />{/if}
    <Section title="Reading" steps>{#each [...going.book.continue, ...going.comic.continue] as work (`${work.kind} ${work.id}`)}<Work {work} />{/each}</Section>
    <Section title="Playing" steps>{#each going.game.continue as work (work.id)}<Work {work} />{/each}</Section>
    {#if core.take === 4}<Woven part="words" />{/if}
    <Row of="numbers" look="lengths" on="later" /><Row of="cutout" look="season" on="upcoming" /><Row of="cutout" look="before" on="later" /><Row of="tickets" look="planned" on="upcoming" />
    {#each made as { name, titles }, i (name)}
      {#snippet says()}<Cutout large text={name} art={pool.wideOf(titles.find(({ wide }) => wide) ?? titles[0]!)} onclick={() => core.library({ from: `list:${name}` })} />{/snippet}
      {#snippet end()}{#if i}<Text quiet>{titles.length} titles</Text>{:else}<Button icon="plus" label="New list" onclick={() => {}} />{/if}{/snippet}
      <Section title={name} {says} {end} steps>{#each titles as one (one.id)}<Title title={pool.card(one, pool.factsOf(one))} caption />{/each}</Section>
    {/each}
    <More kind="" focus="yours" />
  </Page>
{:else if page === 'genre' || page === 'studio' || page === 'person'}
  <Page hero={topOf ? top : undefined}>
    {#if page === 'genre'}
      {@const mine = pool.ofGenre(about, 0, 60).filter(({ kind }) => !core.kindNow || kind === core.kindNow)}{@const shows = mine.filter(({ kind }) => kind === 'show')}
      <Section title="Worth a look" size="large" steps>{#each mine.filter(({ wide }) => wide).slice(0, 5) as one (one.id)}<Screen title={one} large caption={false} />{/each}</Section>
      <Section title="New to you" steps>{#each mine.slice(5, 17) as one (one.id)}<Screen title={one} />{/each}</Section>
      <Section title="Shows" steps>{#each mine.filter(({ kind }) => kind === 'show').slice(0, 12) as one (one.id)}<Screen title={one} line={String(one.year ?? '')} />{/each}</Section>
    {:else if house && !house.told}
      <Section title="Newest" size="large" steps>{#each house.titles.filter(({ wide }) => wide).toSorted((one, other) => (other.year ?? 0) - (one.year ?? 0)).slice(0, 5) as one (one.id)}<Screen title={one} large caption={false} />{/each}</Section>
      <Section title={house.kind === 'Network' ? 'Shows' : 'Movies'} steps>{#each house.titles as one (one.id)}<Screen title={one} />{/each}</Section>
    {:else if house}<Row of="large" look="newest" {on} /><Row of="numbers" look="top" {on} /><Row of="numbers" look="decades" {on} />
    {:else}<Row of="cards" look="line" on="person" /><Row of="numbers" look="decades" on="person" />{/if}
  </Page>
{:else}<Page><Grid /></Page>{/if}
