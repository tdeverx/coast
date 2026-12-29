<!-- One genre: all movies and shows of it on the grid of the library. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Hero, Page } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import Grid from '../library/Grid.svelte';
  import { partsIn, settingsOf } from '../library/sentence';
  import { genreOf } from '../library/shelf.svelte';
  import { useBar } from '../search/bar.svelte';
  let { name }: { name: string } = $props();
  const bar = useBar();
  const may = $derived(page.data.capabilities);
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const shelf = untrack(() => genreOf(name, page.data.user?.id ?? '')), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; untrack(() => void shelf.load()); });
  const none = $derived(shelf.none), away = $derived(shelf.failed && !shelf.all);
  /** As the library writes it. */
  const called = $derived(shelf.all?.genres.find((one) => one.toLowerCase() === name.toLowerCase()) ?? name);
</script>

{#snippet hero()}
  {#if away}<Hero full titles={[{ id: 'genre-away', name: 'This didn’t load', story: 'Coast did not answer.', sky: 'fog' }]}>{#snippet actions()}<Button material="clear" icon="retry" label="Try again" onclick={() => void shelf.load()} />{/snippet}</Hero>
  {:else}<Hero full titles={[{ id: 'genre-none', name, story: 'Nothing in your library is called that.', sky: 'clear' }]}>{#snippet actions()}<Button material="clear" icon="layers" label="All genres" onclick={() => void bar.find('in-genres')} />{/snippet}</Hero>{/if}
{/snippet}

<Page hero={none || away ? hero : undefined}>{#if !none && !away}<Grid {shelf} name={called} settings={settingsOf(shelf, { parts: partsIn(shelf.now?.titles ?? []), servers: shelf.now?.servers, more: true })} all="Show all of it" {known} />{/if}</Page>
