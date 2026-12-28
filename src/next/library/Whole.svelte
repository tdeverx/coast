<!-- All movies or all shows: a few shelves first, then a sentence that says which of them, and those in groups that each begin with their letter, their year or their length. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Letters, Button, Cell, Empty, Hero, Lazy, Page, Rank, Section, Stack, Text, Waiting, type Featured } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { growing } from '../card/growing.svelte';
  import type { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import Title from '../card/Title.svelte';
  import { made } from '../for-you/cards';
  import type { Place } from '../places';
  import { isWide } from '../pictures';
  import { plays } from '../plays.svelte';
  import Marks from '../title/Marks.svelte';
  import { heroOf, shownOf } from '../titles';
  import Group from './Group.svelte';
  import ListOf from './ListOf.svelte';
  import { halfwayOf } from './lists';
  import Nothing from './Nothing.svelte';
  import { lengths, orders, plain, seens, type Choice, type Said } from './sentence';
  import { shelfOf } from './shelf.svelte';
  let { place, known }: { place: Place & { type: 'movie' | 'show' }; known?: Known } = $props();
  const kind = untrack(() => place.type), few = $derived(place.name.toLowerCase()), can = $derived(canOf(page.data));
  const shelf = untrack(() => shelfOf(kind, page.data.user?.id ?? '')), { cards } = shelf;
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  let read = '';
  $effect(() => { if (read !== revision) { read = revision; untrack(() => void shelf.load()); } });
  const shelves = $derived(shelf.shelves), none = $derived(!!shelf.all && !shelf.all.titles.length);

  // The first of them with a picture wide enough to stand on top.
  const lead = $derived.by(() => { const all = cards.of(shelves?.leads ?? []); return all.find(isWide) ?? (cards.has(shelves?.leads ?? []) ? all[0] : undefined); });

  const lots = $derived(shelf.lots);
  let list = $state<ReturnType<typeof Lazy>>();
  const row = $derived([...(shelves?.newest ?? []), ...(shelves?.best ?? []), ...(shelves?.old ?? [])]);
  $effect(() => known?.show(row));
  const any = () => { const id = shelf.found[Math.floor(Math.random() * shelf.found.length)]?.id; if (id) void plays.media(id); };
  const kinds = $derived<Choice[]>([{ value: '', label: 'Everything' }, ...(shelf.all?.genres ?? []).map((genre) => ({ value: genre, label: genre }))]);
</script>

{#snippet actions(it: Featured)}
  {#if can.play}<Button material="clear" icon="play" label="Play" onclick={() => void plays.media(it.id)} />{/if}
  <Button bare material="none" icon="info" label="Learn more" onclick={() => void goto(`/media/${it.id}`)} />
  {#if lead}<Marks item={lead} />{/if}
{/snippet}
{#snippet hero()}
  {#if none}<Nothing id={place.id} name={`No ${few} yet`} story="They show here once your library has some." />
  {:else if lead}<Hero titles={[heroOf(lead, { note: shelf.all?.titles.find(({ id }) => id === lead.id)?.seen ? undefined : 'Never played' })]} covered={growing.busy} {actions} />
  {:else}<Hero titles={[{ id: place.id, name: place.name, loading: true }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>{/if}
{/snippet}
{#snippet waiting()}<Waiting />{/snippet}
{#snippet away()}<Empty sky="fog" title="This didn’t load" line="Coast did not answer."><Button material="clear" icon="retry" label="Try again" onclick={() => void shelf.load()} /></Empty>{/snippet}

{#snippet part(key: keyof Said, choices: Choice[])}{#snippet options()}{#each choices as { value, label } (value)}<Cell {label} pressed={shelf.said[key] === value} onclick={() => shelf.say({ [key]: value })} />{/each}{/snippet}<Button label={choices.find(({ value }) => value === shelf.said[key])?.label ?? shelf.said[key]} menu={options} />{/snippet}
{#snippet sentence()}{@render part('genre', kinds)}<Text role="title">{shelf.said.genre ? few : `in ${few}`}</Text>{@render part('seen', seens)}{@render part('long', lengths(kind))}{@render part('order', orders)}{/snippet}
{#snippet end()}<Stack across><Text quiet counts>{shelf.found.length}</Text>{#if can.play && shelf.found.length}<Button bare icon="shuffle" label="Play any of these" onclick={any} />{/if}</Stack>{/snippet}
{#snippet nothing()}<Empty caption sky="clear" title="Nothing like that" line="Take one of them off and there is more."><Button material="clear" label={`Show all ${few}`} onclick={() => shelf.say({ ...plain, order: shelf.said.order })} /></Empty>{/snippet}

<Page hero={shelf.failed && !shelf.all ? undefined : hero}>
  {#if !none}
    <ListOf list={halfwayOf(kind)!} quiet {known} />
    {#if shelves}
      <Section title="New in your library" steps instead={cards.has(shelves.newest) ? undefined : waiting}>{#each cards.of(shelves.newest) as item (item.id)}<Title title={shownOf(item)} {known} />{/each}</Section>
      {#if shelves.best.length}<Section title="Your best ten" foot steps instead={cards.has(shelves.best) ? undefined : waiting}>{#each cards.of(shelves.best) as item, i (item.id)}<Rank place={i + 1} art={shownOf(item).tall}><Title title={shownOf(item)} {known} /></Rank>{/each}</Section>{/if}
      {#if shelves.old.length}<Section title="Here for a year, never played" steps instead={cards.has(shelves.old) ? undefined : waiting}>{#each cards.of(shelves.old) as item (item.id)}<Title title={{ ...shownOf(item), line: made(item) }} {known} />{/each}</Section>{/if}
    {/if}
    <Section title={place.name} says={shelf.all ? sentence : undefined} end={shelf.all ? end : undefined} list="whole" shown={shelf.as} instead={shelf.failed && !shelf.all ? away : !shelf.all ? waiting : lots.length ? undefined : nothing}>
      <Letters label="Go to" marks={lots.map(({ key, short }) => ({ id: key, says: short }))} onto={(key) => list?.show(key)}>
        <Lazy bind:this={list} label={place.name} gap="section" items={lots} key={({ key }) => key} heights={shelf.heights}>{#snippet children(lot)}
          <Group {shelf} {lot} {known} />
        {/snippet}</Lazy>
      </Letters>
    </Section>
  {/if}
</Page>
