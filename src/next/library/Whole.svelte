<!-- All movies or all shows, in groups that each begin with their letter, their year or their length. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import type { Place } from '../places';
  import Grid from './Grid.svelte';
  import Nothing from './Nothing.svelte';
  import { settingsOf } from './sentence';
  import { shelfOf } from './shelf.svelte';
  let { place, known }: { place: Place & { type: 'movie' | 'show' }; known?: Known } = $props();
  const kind = untrack(() => place.type), few = $derived(place.name.toLowerCase());
  const shelf = untrack(() => shelfOf(kind, page.data.user?.id ?? ''));
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  let read = '';
  $effect(() => { if (read !== revision) { read = revision; untrack(() => void shelf.load()); } });
  const none = $derived(!!shelf.all && !shelf.all.titles.length);
</script>

{#snippet nothing()}<Nothing id={place.id} name={`No ${few} yet`} story="They show here once your library has some." />{/snippet}

<Page hero={none ? nothing : undefined}>{#if !none}<Grid {shelf} name={place.name} settings={settingsOf(shelf, { genres: shelf.all?.genres })} {known} />{/if}</Page>
