<!-- Someone's page, in one of four ways. Everything is on it, and nothing on it has to be chosen. Only the progress keeps its parts. -->
<script lang="ts">
  import { Button, Deck, Heads, Hero, Page, Rank, Section, Text, type Featured } from '../../coastal';
  import Title from '../card/Title.svelte';
  import { useCore } from '../core/core.svelte';
  import * as pool from '../row-styles/pool';
  import Back from './Back.svelte';
  import Best from './Best.svelte';
  import { YOU, between, dateOf, did, facesOf, near, nights, seen, shown, someone, top, wallOf, type Thing } from './data';
  import Going from './Going.svelte';
  import Night from './Night.svelte';
  import Now from './Now.svelte';
  import One from './One.svelte';
  import People from './People.svelte';
  import { useCompany } from './state.svelte';
  let { name }: { name?: string } = $props();
  const core = useCore(), company = useCompany(), take = $derived(core.take), one = $derived(someone(name)), both = $derived(one.you ? undefined : between(one.name));
  const joined = $derived(company.joined(one.name)), whose = $derived(one.you ? 'You' : one.name);
  const titles = $derived.by((): Featured[] => {
    const own = top(one, { note: one.now && !one.you ? `Watching ${one.now.thing.title!.name}` : undefined });
    if (take === 2) return [{ ...own, art: undefined, wall: wallOf(one) }];
    if (take === 1 && one.now && !one.you) return [own, shown(one.now.thing.title!, { path: `${one.name} is watching`, facts: [one.now.at, `${one.now.left} min left`] })];
    return [own];
  });
</script>

{#snippet actions({ path }: Featured)}
  {#if one.you}<Button material="clear" icon="settings" label="Edit" onclick={() => {}} /><Button bare material="none" icon="share" label="Share" onclick={() => {}} />
  {:else if one.now}<Button material="clear" icon={joined ? 'check' : 'party'} label={joined ? (one.now.open ? 'You’re in' : 'You asked') : one.now.open ? 'Join' : 'Ask to join'} onclick={() => company.join(one.name)} /><Button bare material="none" icon={path ? 'info' : 'chat'} label={path ? 'Learn more' : 'Message'} onclick={() => { if (path) core.open(one.now!.thing.id); }} />
  {:else}<Button material="clear" icon="party" label="Watch together" onclick={() => {}} /><Button bare material="none" icon="chat" label="Message" onclick={() => {}} />{/if}
{/snippet}
{#snippet hero()}<Hero {titles} {actions} />{/snippet}
{#snippet row(title: string, things: Thing[])}<Section {title} steps>{#each things as thing (thing.id)}<One one={thing} />{/each}</Section>{/snippet}
{#snippet records()}<Section title="Music" foot steps>{#each one.albums as { id, work } (id)}<Deck as="record" name={work!.name} line={work!.line} arts={[work!.art]} onclick={() => core.openWork('album', work!.id)} />{/each}</Section>{/snippet}
{#snippet lists()}<Section title="Lists" foot steps>{#each one.lists as { name, line, of } (name)}<Deck {name} {line} arts={of.map(({ title }) => pool.tallOf(title!))} onclick={() => {}} />{/each}</Section>{/snippet}
{#snippet evenings()}<Section title={one.you ? 'Nights with friends' : 'Nights together'} steps>{#each nights(one.name) as night (night.thing.id)}<Night {night} />{/each}</Section>{/snippet}
{#snippet waits()}<Section title="Coming up" steps>{#each one.waits as { title, days } (title.id)}<Rank place={dateOf(days)} label={near(days)} art={pool.wideOf(title)}><One one={seen(title)} /></Rank>{/each}</Section>{/snippet}
{#snippet progress()}<Going who={one} />{/snippet}

{#key `${take} ${one.name}`}<Page {hero}>
  {#if take === 1}
    {@render progress()}
    {@render waits()}
    {@render row('Reading', [...one.books.slice(0, 5), ...one.comics])}
    {@render row('Playing', one.games)}
    <Section title={`${whose} again and again`} size="large" steps>{#each one.again as title (title.id)}<Title title={pool.card(title, pool.factsOf(title))} large onopen={() => core.open(title.id)} />{/each}</Section>
    {@render records()}
    {@render row(one.genres[0], one.movies.filter(({ title }) => title!.genres.includes(one.genres[0])).concat(one.shows))}
    {#if both}{@render row('You both love', both.both)}{/if}
    {@render lists()}
    {@render evenings()}
    {@render row(one.genres[1], [...one.movies].reverse())}
  {:else if take === 2}
    <Section title={one.you ? 'You lately' : `${one.name} lately`} steps>{#if one.now && !one.you}<Now who={one} />{/if}{#each did[one.name]! as thing (thing.id)}<One one={thing} />{/each}</Section>
    {@render progress()}
    <Best title="Movies" things={one.movies} />
    <Best title="Shows" things={one.shows} />
    {@render records()}
    {@render row('Books and comics', [...one.books, ...one.comics])}
    <Best title="Games" things={one.games} />
    {@render lists()}
    {#if both}{@render row(`You and ${one.name}`, both.both)}{/if}
    {@render evenings()}
  {:else if take === 3}
    {@render progress()}
    <Back who={one.name} />
  {:else if both}
    <Section title="Watch on together" steps>{#if one.now}<Now who={one} />{/if}{#each both.along as thing (thing.id)}<One one={thing} wide />{/each}</Section>
    {@render row(`${one.name} loves, new to you`, both.fresh)}
    {@render row('You both love', both.both)}
    {@render row('Where you disagree', both.apart)}
    {@render row('You both want to see', both.want)}
    {@render evenings()}
    {@render progress()}
    {@render records()}
    {@render row('Books and comics', [...one.books, ...one.comics])}
    {@render row('Games', one.games)}
    {@render lists()}
  {:else}
    {@render progress()}
    {#each ['Mira', 'Joss', 'Ana', 'Theo'] as friend (friend)}
      {#snippet says()}<Heads faces={facesOf([YOU, friend])} /><Text role="title">You and {friend} both love</Text>{/snippet}
      <Section title={`You and ${friend} both love`} {says} steps>{#each between(friend).both as thing (thing.id)}<One one={thing} />{/each}</Section>
    {/each}
    {@render evenings()}
    {@render records()}
    {@render row('Books and comics', [...one.books, ...one.comics])}
    {@render row('Games', one.games)}
    {@render lists()}
    <People alike />
  {/if}
</Page>{/key}
