<!-- All movies or all shows: a sentence that says which of them, and those in groups that each begin with their letter, their year or their length. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import type { Place } from '../places';
  import Grid, { type Part } from './Grid.svelte';
  import Nothing from './Nothing.svelte';
  import { lengths, orders, seens } from './sentence';
  import { shelfOf } from './shelf.svelte';
  let { place, known }: { place: Place & { type: 'movie' | 'show' }; known?: Known } = $props();
  const kind = untrack(() => place.type), few = $derived(place.name.toLowerCase());
  const shelf = untrack(() => shelfOf(kind, page.data.user?.id ?? ''));
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  let read = '';
  $effect(() => { if (read !== revision) { read = revision; untrack(() => void shelf.load()); } });
  const none = $derived(!!shelf.all && !shelf.all.titles.length);
  const sentence = $derived<Part[]>([{ key: 'genre', choices: [{ value: '', label: 'Everything' }, ...(shelf.all?.genres ?? []).map((genre) => ({ value: genre, label: genre }))] }, shelf.said.genre ? few : `in ${few}`,
    { key: 'seen', choices: seens }, { key: 'long', choices: lengths(kind) }, { key: 'order', choices: orders }]);
</script>

{#snippet nothing()}<Nothing id={place.id} name={`No ${few} yet`} story="They show here once your library has some." />{/snippet}

<Page hero={none ? nothing : undefined}>{#if !none}<Grid {shelf} name={place.name} {sentence} {known} />{/if}</Page>
