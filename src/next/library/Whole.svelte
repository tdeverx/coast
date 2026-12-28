<!-- All there is of one type: the library's one grid, in groups that each begin with their letter, their year or their length. What to go on with and what else there is to find stands on its Discover. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import type { LibraryType } from '#lib/library-types.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import type { Place } from '../places';
  import Grid from './Grid.svelte';
  import Nothing from './Nothing.svelte';
  import { settingsOf } from './sentence';
  import { shelfOf, worksOf, type Shelf } from './shelf.svelte';
  let { place, known }: { place: Place & { type: LibraryType }; known?: Known } = $props();
  const kind = untrack(() => place.type), few = $derived(place.name.toLowerCase());
  const shelf = untrack(() => { const who = page.data.user?.id ?? ''; return (kind === 'movie' || kind === 'show' ? shelfOf(kind, who) : worksOf(kind, who)) as Shelf<ShelfItem>; });
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  let read = '';
  $effect(() => { if (read !== revision) { read = revision; untrack(() => void shelf.load()); } });
  const none = $derived(!!shelf.all && !shelf.all.titles.length);
</script>

{#snippet nothing()}<Nothing id={place.id} name={`No ${few} yet`} story="They show here once your library has some." />{/snippet}

<Page hero={none ? nothing : undefined}>{#if !none}<Grid {shelf} name={kind === 'music' ? 'Albums' : place.name} settings={settingsOf(shelf, { genres: shelf.all?.genres })} {known} />{/if}</Page>
