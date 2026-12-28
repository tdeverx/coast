<!-- The page behind each line of the menu that has a list of titles: a type with all of it, Later and Upcoming. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Button, Hero, Page, Segmented } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import type { Place } from '../places';
  import { useBar } from '../search/bar.svelte';
  import { planning } from '../planning/opening';
  import ListOf from './ListOf.svelte';
  import Parties from './Parties.svelte';
  import Soon from './Soon.svelte';
  import { allOf, halfwayOf, laterOf, soonOf, sorts, upcomingOf, type List, type Sort } from './lists';
  let { place }: { place: Place } = $props();
  const bar = useBar(), may = $derived(page.data.capabilities);
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  let sort = $state<Sort>('added');
  const all = $derived(place.type && allOf(place.type, place.name, sort)), halfway = $derived(place.type && halfwayOf(place.type));
  const lists = $derived<List[]>(place.id === 'later' ? laterOf(bar.places) : place.id === 'upcoming' ? upcomingOf(bar.places) : []);
  /** What comes week by week is only known of movies and shows. */
  const soon = $derived(place.id === 'upcoming' && bar.places.some(({ type }) => type === 'movie' || type === 'show'));
  const parties = $derived(place.id === 'upcoming' ? planning.going() : []);
  /** Which lists turned out to have something. */
  let filled = $state<Record<string, boolean>>({});
  const told = (id: string) => (has: boolean) => { filled[id] = has; };
  const none = $derived(all ? filled[all.id] === false : lists.every(({ id }) => filled[id] === false) && (!soon || filled.soon === false) && !parties.length);
  const empty = $derived(place.id === 'later' ? { name: 'Nothing kept yet', story: 'Keep something for later and it waits here.' }
    : place.id === 'upcoming' ? { name: 'Nothing coming up', story: 'What you follow shows here before it comes out.' }
    : { name: `No ${place.name.toLowerCase()} yet`, story: 'They show here once your library has some.' });
</script>

{#snippet order()}<Segmented label="Order" options={sorts} bind:value={sort} />{/snippet}
{#snippet nothing()}<Hero full titles={[{ id: `none-${place.id}`, ...empty, sky: 'clear' }]}>{#snippet actions()}<Button material="clear" icon="home" label="For You" href="/for-you" />{/snippet}</Hero>{/snippet}

<Page hero={none ? nothing : undefined}>
  {#if !none}
    {#if halfway}<ListOf list={halfway} quiet {known} />{/if}
    {#if all}<ListOf list={all} whole {known} end={order} onfilled={told(all.id)} />{/if}
    {#if parties.length}<Parties {parties} />{/if}
    {#if soon}<Soon {known} onfilled={told('soon')} />{/if}
    {#each lists as list (list.id)}<ListOf {list} {known} as={place.id === 'upcoming' ? soonOf : undefined} onfilled={told(list.id)} />{/each}
  {/if}
</Page>
