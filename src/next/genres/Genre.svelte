<!-- One genre or theme across the enabled library types. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Hero, Page } from 'coastal';
  import Lost from '../Lost.svelte';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { knowing } from '../card/knowing.svelte';
  import Grid from '../library/Grid.svelte';
  import { partsIn, settingsOf } from '../library/sentence';
  import { genreOf } from '../library/shelf.svelte';
  import { useBar } from '../search/bar.svelte';
  let { name }: { name: string } = $props();
  const bar = useBar();
  const known = knowing();
  const shelf = untrack(() => genreOf(name, page.data.user?.id ?? '', bar.libraryKinds)), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; untrack(() => void shelf.load()); });
  const none = $derived(shelf.none), away = $derived(shelf.failed && !shelf.all);
  /** As the library writes it. */
  const called = $derived(shelf.all?.genres.find((one) => one.toLowerCase() === name.toLowerCase()) ?? name);
</script>

{#snippet hero()}
  {#if away}<Lost stage="failed" onretry={() => void shelf.load()} />
  {:else}<Hero full titles={[{ id: 'genre-none', name, story: 'Nothing in your library is called that.', sky: 'clear' }]}>{#snippet actions()}<Button material="clear" icon="layers" label="All genres" onclick={() => void bar.find('in-genres')} />{/snippet}</Hero>{/if}
{/snippet}

<Page hero={none || away ? hero : undefined}>{#if !none && !away}<Grid {shelf} name={called} settings={settingsOf(shelf, { parts: partsIn(shelf.now?.titles ?? []), servers: shelf.now?.servers, more: true })} all="Show all of it" {known} />{/if}</Page>
