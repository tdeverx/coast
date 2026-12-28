<!-- Every list someone made, the one changed last on top. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Dock, Hero, Page, Section, Stack, Waiting } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import { useFoot } from '../foot.svelte';
  import { listsOf } from './all.svelte';
  import { making } from './making.svelte';
  import Row from './Row.svelte';
  import { factsOf } from './words';
  let { known }: { known?: Known } = $props();
  const lists = untrack(() => listsOf(page.data.user?.id ?? '')), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; untrack(() => void lists.load()); });
  const all = $derived(lists.all ?? []), none = $derived(!!lists.all && !all.length), away = $derived(lists.failed && !lists.all);
  useFoot(() => (all.length ? add : undefined));
</script>

{#snippet add(shown: boolean)}<Dock at="bottom" shown={shown && !making.on}><Stack center><Button icon="plus" label="New list" onclick={() => making.begin()} /></Stack></Dock>{/snippet}
{#snippet waiting()}<Waiting caption />{/snippet}
{#snippet hero()}
  {#if away}<Hero full titles={[{ id: 'lists-away', name: 'This didn’t load', story: 'Coast did not answer.', sky: 'fog' }]}>{#snippet actions()}<Button material="clear" icon="retry" label="Try again" onclick={() => void lists.load()} />{/snippet}</Hero>
  {:else}<Hero full titles={[{ id: 'lists-none', name: 'No lists yet', story: 'Put titles together under a name of your own: from A to Z, ranked, or in chapters.', sky: 'clear' }]}>{#snippet actions()}<Button material="clear" icon="plus" label="New list" onclick={() => making.begin()} />{/snippet}</Hero>{/if}
{/snippet}

<Page hero={none || away ? hero : undefined}>
  {#if !none && !away}
    {#each all as { id, name, many, seen, ids }, i (id)}<Row {name} href={`/lists?view=${id}`} line={factsOf(many, seen).join(', ')} {ids} after={all.slice(i + 1, i + 3).flatMap(({ ids }) => ids)} cards={lists.cards} {known} />
    {:else}<Section title="Your lists" instead={waiting}>{''}</Section>{/each}
  {/if}
</Page>
