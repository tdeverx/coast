<!-- The top of the page of books, comics or games: what you are in the middle of, one after the other, or else the newest. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { Button, Hero, Waiting, type Featured } from 'coastal';
  import type { ProgressExperimentContent } from '#lib/progress-experiment.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { MediaCardPresentation } from '#lib/ui/types.js';
  import { page } from '$app/state';
  import { canOf } from '../card/menu/can';
  import WorkMarks from '../card/menu/WorkMarks.svelte';
  import { plays } from '../plays.svelte';
  import { kindOf } from '../progress/views';
  import { Row } from '../rows.svelte';
  import { shownOf, workHero } from '../titles';
  import type { Cards } from './cards.svelte';
  let { kind, revision, newest, cards }: {
    kind: 'book' | 'comic' | 'game';
    /** Changes when how far you are in something has. */
    revision: string;
    /** What stands here while nothing is begun. */
    newest: string[];
    cards: Cards<ShelfItem>;
  } = $props();
  const row = new Row<ProgressExperimentContent>(), can = $derived(canOf(page.data));
  $effect(() => { void revision; untrack(() => void row.load(`progress/experiment?${new URLSearchParams({ ...kindOf[kind], view: 'continue', page: '1', preview: 'true' })}`, true)); return row.stop; });
  const begun = $derived((row.answer?.view === 'continue' ? row.answer.items : []).slice(0, 5)), asked = $derived(!!row.answer || !!row.failed); // by hand: as many as take turns on For You
  $effect(() => { if (asked && !begun.length) cards.want(newest); });
  const items = $derived((begun.length ? begun : asked ? newest.flatMap((id) => cards.at(id) ?? []) : []).filter((item): item is MediaCardPresentation => 'href' in item));
  let shown = $state(0);
</script>

{#snippet actions(it: Featured)}
  {@const item = items.find(({ id }) => id === it.id)}
  {#if item}
    {@const { thing, href } = shownOf(item)}
    {#if kind !== 'game' && can.play && item.available}<Button material="clear" icon="book" label={item.trackingProgress?.value && !item.watched ? 'Read on' : 'Read'} onclick={() => plays.read({ workId: item.workId })} /><Button bare material="none" icon="info" label="Learn more" onclick={() => void goto(href)} />
    {:else}<Button material="clear" icon="info" label="Learn more" onclick={() => void goto(href)} />{/if}
    {#if thing}{#key thing.id}<WorkMarks {thing} />{/key}{/if}
  {/if}
{/snippet}

{#if items.length}<Hero titles={items.map((item) => workHero(item))} bind:shown {actions} />
{:else}<Hero titles={[{ id: 'loading', name: '', sky: 'dusk' }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>{/if}
