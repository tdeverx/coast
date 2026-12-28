<!-- The page behind each line of the menu that has titles. Movies, shows, Later, lists, genres, Upcoming and the calendar each have one of their own, and so has each list, the other types have a list of all there is. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import Genres from '../genres/Genres.svelte';
  import List from '../lists/List.svelte';
  import Overview from '../lists/Overview.svelte';
  import { keptOn, narrows } from '../narrows.svelte';
  import type { Place } from '../places';
  import { useBar } from '../search/bar.svelte';
  import Calendar from './Calendar.svelte';
  import Later from './Later.svelte';
  import ListOf from './ListOf.svelte';
  import Nothing from './Nothing.svelte';
  import Upcoming from './Upcoming.svelte';
  import Whole from './Whole.svelte';
  import { allOf, laterOf, sorts, type Sort } from './lists';
  let { place, list, onname }: { place?: Place; /** One list someone made, in the place of a place. */ list?: string; /** Hears what that is called. */ onname?: (name: string) => void } = $props();
  const bar = useBar(), may = $derived(page.data.capabilities);
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  /** Of the types without a page of their own. */
  const set = untrack(() => keptOn<{ sort: Sort }>(place?.id ?? '', page.data.user?.id ?? '', { sort: 'added' }));
  if (untrack(() => place?.type && place.type !== 'movie' && place.type !== 'show')) narrows(() => ({ settings: [{ key: 'sort', label: 'Order', icon: 'sliders', value: set.said.sort, choices: sorts, set: set.set('sort'), order: true }], clear: set.clear }));
  const all = $derived(place?.type && allOf(place.type, place.name, set.said.sort));
  /** Which lists turned out to have something. */
  let filled = $state<Record<string, boolean>>({});
  const told = (id: string) => (has: boolean) => { filled[id] = has; };
  const others = $derived(laterOf(bar.places)), screen = $derived(bar.places.some(({ type }) => type === 'movie' || type === 'show'));
</script>

{#snippet nothing()}{#if place}<Nothing id={place.id} name={`No ${place.name.toLowerCase()} yet`} story="They show here once your library has some." />{/if}{/snippet}

{#if list}<List id={list} {known} {onname} />
{:else if !place}<!-- Nowhere. -->
{:else if place.id === 'lists'}<Overview {known} />
{:else if place.id === 'genres'}<Genres {known} />
{:else if place.id === 'upcoming'}<Upcoming {known} />
{:else if place.id === 'calendar'}<Calendar {known} />
{:else if place.id === 'later'}<Later {known} {screen} bare={others.every(({ id }) => filled[id] === false)}>{#each others as list (list.id)}<ListOf {list} quiet {known} onfilled={told(list.id)} />{/each}</Later>
{:else if place.type === 'movie' || place.type === 'show'}<Whole place={{ ...place, type: place.type }} {known} />
{:else if all}
  <Page hero={filled[all.id] === false ? nothing : undefined}>
    {#if filled[all.id] !== false}<ListOf list={all} whole {known} onfilled={told(all.id)} />{/if}
  </Page>
{/if}
