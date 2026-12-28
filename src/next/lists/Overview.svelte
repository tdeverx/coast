<!-- Every list someone made, the one changed last on top. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Dock, Hero, Page, Section, Stack, Waiting } from 'coastal';
  import type { ListsAnswer } from '#lib/list-pages.js';
  import { api } from '#lib/ui/client.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Known } from '../card/known.svelte';
  import { useFoot } from '../foot.svelte';
  import { Cards } from '../library/cards.svelte';
  import { kept } from '../library/shelf.svelte';
  import { making } from './making.svelte';
  import Row from './Row.svelte';
  import { factsOf } from './words';
  let { known }: { known?: Known } = $props();
  class Lists {
    all = $state.raw<ListsAnswer['lists']>(); failed = $state(false);
    readonly cards = new Cards<ShelfItem>('lists/cards', ({ entryId }) => entryId);
    #gone = new AbortController();
    load = async () => { this.failed = false; try { this.all = (await api<ListsAnswer>('lists/rows', undefined, 'GET', { signal: this.#gone.signal })).lists; } catch { if (!this.#gone.signal.aborted) this.failed = true; } };
    stop = () => { this.#gone.abort(); this.cards.stop(); };
  }
  const lists = untrack(() => kept('lists', page.data.user?.id ?? '', () => new Lists())), revision = $derived(contentRevisionKey(page.data, ['tracking']));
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
