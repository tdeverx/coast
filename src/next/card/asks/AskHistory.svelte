<!-- Every time a title was watched, read, listened to or played, each of which can be taken out on its own. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Empty, Swap } from 'coastal';
  import type { Made } from '../badges';
  import { History } from './history.svelte';
  import { heard, paged, pastLine, type Past } from './words';
  let { id, name, kind, round, onsaid, onclose }: { id: string; name: string; kind: Made; /** Of a game: the playthrough whose sessions these are. */ round?: string; onsaid?: (said: string) => void; onclose: () => void } = $props();
  const past = untrack(() => new History(id, kind, round, (said) => onsaid?.(said)));
  let open = $state(true), going = $state.raw<Past>();
  onMount(() => { void past.next(); return past.stop; });
  const title = $derived(kind === 'game' ? 'Play sessions' : paged(kind) ? 'Reading history' : heard(kind) ? 'Listening history' : 'Your history');
  /** What was watched counts towards where you are, and other services follow it. The rest only looks back. */
  const counts = $derived(past.kind === 'screen');
  const shows = $derived(past.all.length ? 'past' : past.failed ? 'failed' : past.reading || (!past.ready && past.target) ? 'busy' : 'none');
  const wrong = $derived(past.refused || past.failed || undefined);
  const remove = async () => { if (going) await past.remove(going); going = undefined; };
</script>

<Dialog bind:open {title} message={counts ? `${name}. Taking one out changes what counts as watched.` : `${name}. Taking one out leaves where you are in it as it is.`} {onclose}>
  <Swap id={shows} what={shows}>
    {#snippet children(shows)}
      {#if shows === 'past'}
        <Cells material="fill" label={title} state={wrong ? 'wrong' : undefined} message={wrong}>
          {#each past.all as one (one.id)}<Cell icon={kind === 'game' ? 'gamepad' : 'clock'} label={one.what} line={pastLine(one)}><Button bare size="small" material="none" icon="close" label="Remove from history" disabled={past.busy || past.reading} onclick={() => (going = one)} /></Cell>{/each}
          {#if past.more}<Cell icon="down" label="Show more" busy={past.reading} onclick={() => void past.next()} />{/if}
        </Cells>
      {:else if shows === 'busy'}<Cells material="fill" label={title}><Cell icon="history" label="Loading history" busy /></Cells>
      {:else if shows === 'failed'}<Empty icon="history" title="The history didn’t load" line={past.failed}><Button icon="retry" label="Try again" onclick={() => void past.next()} /></Empty>
      {:else}<Empty icon="history" title="No history yet" />{/if}
    {/snippet}
  </Swap>
  {#snippet actions()}<Button tinted label="Done" onclick={() => (open = false)} />{/snippet}
</Dialog>
<Dialog bind:open={() => !!going, (is) => { if (!is) going = undefined; }} alert busy={past.busy} title="Remove this from your history?"
  message={counts ? 'Only this one goes, and it cannot be undone. What you watched is counted again from what stays, and Trakt and Jellyfin follow if they know about it.' : `Only this one goes.${heard(kind) ? ' What other services know stays with them.' : ''}`}>
  {#snippet actions()}<Button label="Cancel" disabled={past.busy} onclick={() => (going = undefined)} /><Button tinted danger label="Remove" busy={past.busy} whenBusy={{ label: 'Removing' }} onclick={() => void remove()} />{/snippet}
</Dialog>
