<!-- Everything someone watched, heard, read or played, on the library's grid: each title once for each day it was, under its month. Yours, or a friend's as far as they share it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Hero, Page } from 'coastal';
  import type { PastKind } from '#lib/history-shelf.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import Grid from '../library/Grid.svelte';
  import { pastSettings } from '../library/sentence';
  import { historyOf } from '../library/shelf.svelte';
  import { shownOf } from '../titles';
  import { askedOf, historyPath, lineOf } from './words';
  let { username, onname }: { username: string; /** Hears what the page is called, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const known = new Known(() => ({ friends: !!page.data.capabilities.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const shelf = untrack(() => historyOf(username, page.data.user?.id ?? '')), revision = $derived(contentRevisionKey(page.data, ['tracking', 'social']));
  // An older link can ask for a part of it. After that it is what someone set.
  const asked = untrack(() => askedOf(page.url.searchParams));
  $effect(() => {
    void revision;
    untrack(async () => {
      await shelf.load();
      if (!Object.keys(asked).length) return;
      shelf.say(asked);
      if (page.url.searchParams.get('view') === 'history') void goto(historyPath(username), { replace: true, reset: false });
    });
  });
  $effect(() => { if (shelf.all) onname?.(shelf.all.mine ? 'History' : `${shelf.all.name}’s history`); });
  const kinds = $derived(new Map((shelf.all?.titles ?? []).map(({ id, kind }) => [id, kind as PastKind])));
  const as = (item: ShelfItem, id: string) => { const past = shelf.all?.past.get(id); return { ...shownOf(item), line: past && lineOf(past, kinds.get(id)) }; };
  const lost = $derived(shelf.failed && (shelf.gone || !shelf.all));
</script>

{#snippet hero()}
  {#if lost}<Hero full titles={[shelf.gone ? { id: 'history-gone', name: 'This isn’t shared', story: 'They keep what they watch to themselves, or there is nobody by that name.', sky: 'night' } : { id: 'history-away', name: 'This didn’t load', story: 'Coast did not answer.', sky: 'fog' }]}>{#snippet actions()}{#if shelf.gone}<Button material="clear" icon="home" label="For You" href="/for-you" />{:else}<Button material="clear" icon="retry" label="Try again" onclick={() => void shelf.load()} />{/if}{/snippet}</Hero>
  {:else}<Hero full titles={[{ id: 'history-none', name: 'Nothing here yet', story: shelf.all?.mine ? 'What you watch, hear, read and play shows here.' : 'What they watch, hear, read and play shows here.', sky: 'clear' }]}>{#snippet actions()}<Button material="clear" icon="home" label="For You" href="/for-you" />{/snippet}</Hero>{/if}
{/snippet}

<Page hero={lost || shelf.none ? hero : undefined}>{#if !lost && !shelf.none}<Grid {shelf} name="History" settings={pastSettings(shelf, shelf.all?.titles ?? [], shelf.all?.genres ?? [])} all="Show all of it" draws={false} {as} {known} />{/if}</Page>
