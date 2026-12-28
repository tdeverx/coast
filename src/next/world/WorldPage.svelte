<!-- A whole world as one timeline. It opens where you are in it, and the bar at the foot goes along all of it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Hero, Page, Waiting, type Featured } from 'coastal';
  import { ApiError, api } from '#lib/ui/client.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { WorldAnswer } from '#lib/worlds/model.js';
  import { canOf } from '../card/menu/can';
  import { useAlong } from '../foot.svelte';
  import { useBar } from '../search/bar.svelte';
  import EveryLine from './EveryLine.svelte';
  import { worldLine } from './line';
  import Orders from './Orders.svelte';
  import Timeline from './Timeline.svelte';
  import { Trip } from './trip.svelte';
  import { Verse } from './verse.svelte';
  let { id, onname }: { id: string; /** Hears what it is called, for the name of the tab. */ onname?: (name: string) => void } = $props();

  let verse = $state.raw<Verse>(), stage = $state<'loading' | 'ready' | 'gone' | 'failed'>('loading');
  const trip = new Trip(), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  // The menu's button says which one this is.
  const bar = useBar();
  $effect(() => () => { bar.world = undefined; });
  let asking: AbortController | undefined;
  /** `quiet`: something changed, so what is shown stays until the new answer is there. */
  async function load(quiet = false) {
    asking?.abort();
    const { signal } = asking = new AbortController();
    if (!quiet) { stage = 'loading'; verse = undefined; }
    try {
      const answer = await api<WorldAnswer>(`worlds/${encodeURIComponent(id)}`, undefined, 'GET', { signal });
      if (verse) verse.u = answer; else verse = new Verse(answer);
      if (!verse.line.length) { stage = 'gone'; return; }
      stage = 'ready'; bar.world = { name: answer.name, logo: answer.logo ?? undefined };
      onname?.(answer.name);
    } catch (cause) { if (!signal.aborted && !quiet) stage = cause instanceof ApiError && cause.status === 404 ? 'gone' : 'failed'; }
  }
  $effect(() => { void id; untrack(() => void load()); return () => asking?.abort(); });
  let known: string | undefined;
  $effect(() => { const now = revision; untrack(() => { if (known !== undefined && known !== now && stage === 'ready') void load(true); known = now; }); });
  const can = $derived(canOf(page.data));
  useAlong(() => (stage === 'ready' && verse ? worldLine({ verse, trip, may: can.play, orders }) : undefined));
  const empty = $derived<Featured>(stage === 'gone' ? { id: 'gone', name: 'This world isn’t here', story: 'It may have been renamed, or the link is not right.', sky: 'dusk' } : { id: 'failed', name: 'This page can’t be reached', story: 'Coast did not answer. Try again in a moment.', sky: 'dusk' });
</script>

{#snippet orders()}{#if verse}<Orders {verse} />{/if}{/snippet}
{#snippet hero()}
  {#if stage === 'loading'}<Hero full titles={[{ id: 'loading', name: '', sky: 'dusk' }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>
  {:else}<Hero full titles={[empty]}>{#snippet actions()}
    {#if stage === 'failed'}<Button material="clear" icon="retry" label="Try again" onclick={() => load()} />{/if}
    <Button material="clear" icon="home" label="For You" href="/for-you" />
  {/snippet}</Hero>{/if}
{/snippet}

{#if verse && stage === 'ready'}{#if verse.every && !verse.route}<EveryLine {verse} {trip} />{:else}<Timeline {verse} {trip} />{/if}
{:else}<Page {hero} />{/if}
