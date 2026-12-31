<!-- The pages that have titles and are no rows: the library's grid for each type, for movies and shows together and for the people in them, what is upcoming, and each list. -->
<script lang="ts">
  import { knowing } from '../card/knowing.svelte';
  import List from '../lists/List.svelte';
  import type { Place } from '../places';
  import People from './People.svelte';
  import Upcoming from './Upcoming.svelte';
  import Whole from './Whole.svelte';
  let { place, list, title, onname }: { place?: Place; /** Only the people in this one. */ title?: string; /** One list someone made, in the place of a place. */ list?: string; /** Hears what that is called. */ onname?: (name: string) => void } = $props();
  const known = knowing();
</script>

{#if list}<List id={list} {known} {onname} />
{:else if !place}<!-- Nowhere. -->
{:else if place.id === 'upcoming'}<Upcoming {known} />
{:else if place.id === 'people'}{#key title}<People {title} {onname} />{/key}
{:else if place.type || place.id === 'screen'}{#key place.id}<Whole {place} {known} />{/key}
{/if}
