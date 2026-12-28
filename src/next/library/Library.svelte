<!-- The page behind each line of the menu that has titles. Each type has all there is of it, and Later, lists, genres, Upcoming, the calendar and each list have one of their own. -->
<script lang="ts">
  import { page } from '$app/state';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import Genres from '../genres/Genres.svelte';
  import List from '../lists/List.svelte';
  import Overview from '../lists/Overview.svelte';
  import type { Place } from '../places';
  import { useBar } from '../search/bar.svelte';
  import Calendar from './Calendar.svelte';
  import Later from './Later.svelte';
  import ListOf from './ListOf.svelte';
  import Upcoming from './Upcoming.svelte';
  import Whole from './Whole.svelte';
  import { laterOf } from './lists';
  let { place, list, onname }: { place?: Place; /** One list someone made, in the place of a place. */ list?: string; /** Hears what that is called. */ onname?: (name: string) => void } = $props();
  const bar = useBar(), may = $derived(page.data.capabilities);
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  /** Which lists turned out to have something. */
  let filled = $state<Record<string, boolean>>({});
  const told = (id: string) => (has: boolean) => { filled[id] = has; };
  const others = $derived(laterOf(bar.places)), screen = $derived(bar.places.some(({ type }) => type === 'movie' || type === 'show'));
</script>

{#if list}<List id={list} {known} {onname} />
{:else if !place}<!-- Nowhere. -->
{:else if place.id === 'lists'}<Overview {known} />
{:else if place.id === 'genres'}<Genres {known} />
{:else if place.id === 'upcoming'}<Upcoming {known} />
{:else if place.id === 'calendar'}<Calendar {known} />
{:else if place.id === 'later'}<Later {known} {screen} bare={others.every(({ id }) => filled[id] === false)}>{#each others as list (list.id)}<ListOf {list} quiet {known} onfilled={told(list.id)} />{/each}</Later>
{:else if place.type}{#key place.type}<Whole place={{ ...place, type: place.type }} {known} />{/key}
{/if}
