<!-- Every genre of the movies and shows someone has, the largest first. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Hero, Page, Section, Waiting } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import Nothing from '../library/Nothing.svelte';
  import { genresOf } from '../library/shelf.svelte';
  import Row from '../lists/Row.svelte';
  import { factsOf } from '../lists/words';
  let { known }: { known?: Known } = $props();
  const shelf = untrack(() => genresOf(page.data.user?.id ?? '')), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; untrack(() => void shelf.load()); });
  /** by hand: how many of a genre stand in its row */
  const START = 20;
  const newest = $derived([...(shelf.all?.titles ?? [])].sort((a, b) => b.added.localeCompare(a.added)));
  const all = $derived((shelf.all?.genres ?? []).map((name, at) => { const its = newest.filter(({ genres }) => genres.includes(at)); return { name, many: its.length, seen: its.filter(({ seen }) => seen === 2).length, ids: its.slice(0, START).map(({ id }) => id) }; }));
  const none = $derived(!!shelf.all && !all.length), away = $derived(shelf.failed && !shelf.all);
</script>

{#snippet waiting()}<Waiting caption />{/snippet}
{#snippet hero()}{#if away}<Hero full titles={[{ id: 'genres-away', name: 'This didn’t load', story: 'Coast did not answer.', sky: 'fog' }]}>{#snippet actions()}<Button material="clear" icon="retry" label="Try again" onclick={() => void shelf.load()} />{/snippet}</Hero>{:else}<Nothing id="genres" name="No genres yet" story="They show here once your library has some." />{/if}{/snippet}

<Page hero={none || away ? hero : undefined}>
  {#if !none && !away}
    {#each all as { name, many, seen, ids }, i (name)}<Row {name} href={`/genres/${encodeURIComponent(name)}`} line={factsOf(many, seen).join(', ')} {ids} after={all.slice(i + 1, i + 3).flatMap(({ ids }) => ids)} cards={shelf.cards} turn={i} {known} />
    {:else}<Section title="Genres" instead={waiting}>{''}</Section>{/each}
  {/if}
</Page>
