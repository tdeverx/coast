<!-- Every time a title was watched, read, listened to or played, each of which can be taken out on its own, or several at once. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Divider, Empty, Swap } from 'coastal';
  import Trouble from '../../Trouble.svelte';
  import { many } from '../../when';
  import type { Made } from '../badges';
  import { History } from './history.svelte';
  import { heard, paged, pastLine, type Past } from './words';
  let { id, name, kind, round, onsaid, onclose }: { id: string; name: string; kind: Made; /** Of a game: the playthrough whose sessions these are. */ round?: string; onsaid?: (said: string) => void; onclose: () => void } = $props();
  const past = untrack(() => new History(id, kind, round, (said) => onsaid?.(said)));
  let open = $state(true), going = $state.raw<readonly Past[]>([]), asks = $state(false);
  /** The ones that are ticked, while someone chooses several. */
  let ticked = $state.raw<ReadonlySet<string>>();
  onMount(() => { void past.next(); return past.stop; });
  const title = $derived(kind === 'game' ? 'Play sessions' : paged(kind) ? 'Reading history' : heard(kind) ? 'Listening history' : 'Your history');
  /** What was watched counts towards where you are, and other services follow it. The rest only looks back. */
  const counts = $derived(past.kind === 'screen');
  const shows = $derived(past.all.length ? 'past' : past.failed ? 'failed' : past.reading || (!past.ready && past.target) ? 'busy' : 'none');
  const wrong = $derived(past.refused || past.failed || undefined);
  const chosen = $derived(past.all.filter(({ id }) => ticked?.has(id))), every = $derived(!past.more && past.all.length > 0 && chosen.length === past.all.length), several = $derived(going.length > 1);
  const tick = (id: string) => { const next = new Set(ticked); if (!next.delete(id)) next.add(id); ticked = next; };
  /** Everything there is, also what no page of it showed yet. */
  const all = async () => { if (every) ticked = new Set(); else if (await past.whole() && ticked) ticked = new Set(past.all.map(({ id }) => id)); };
  const ask = (which: readonly Past[]) => { going = which; asks = true; };
  const remove = async () => { await past.remove(going); asks = false; if (!past.refused) ticked = undefined; };
</script>

<Dialog bind:open {title} message={counts ? `${name}. Taking one out changes what counts as watched.` : `${name}. Taking one out leaves where you are in it as it is.`} {onclose}>
  <Swap id={shows} what={shows}>
    {#snippet children(shows)}
      {#if shows === 'past'}
        <Cells material="fill" label={title} state={wrong ? 'wrong' : undefined} message={wrong}>
          {#if ticked}<Cell label="All of them" pressed={every} busy={past.reading} disabled={past.busy} onclick={() => void all()} /><Divider />{/if}
          {#each past.all as one (one.id)}
            {#if ticked}<Cell label={one.what} line={pastLine(one)} pressed={ticked.has(one.id)} disabled={past.busy} onclick={() => tick(one.id)} />
            {:else}<Cell icon={kind === 'game' ? 'gamepad' : 'clock'} label={one.what} line={pastLine(one)}><Button bare size="small" material="none" icon="trash" label="Remove from history" disabled={past.busy || past.reading} onclick={() => ask([one])} /></Cell>{/if}
          {/each}
          {#if past.more}<Cell icon="down" label="Show more" busy={past.reading} onclick={() => void past.next()} />{/if}
        </Cells>
      {:else if shows === 'busy'}<Cells material="fill" label={title}><Cell icon="history" label="Loading history" busy /></Cells>
      {:else if shows === 'failed'}<Trouble dialog what="The history" line={past.failed} onretry={() => void past.next()} />
      {:else}<Empty icon="history" title="No history yet" />{/if}
    {/snippet}
  </Swap>
  {#snippet actions()}
    {#if ticked}<Button label="Cancel" disabled={past.busy} onclick={() => (ticked = undefined)} /><Button tinted danger label={chosen.length ? `Remove ${chosen.length}` : 'Remove'} disabled={!chosen.length || past.busy || past.reading} onclick={() => ask(chosen)} />
    {:else}{#if past.all.length > 1}<Button label="Choose several" onclick={() => (ticked = new Set())} />{/if}<Button tinted label="Done" onclick={() => (open = false)} />{/if}
  {/snippet}
</Dialog>
<Dialog bind:open={asks} alert busy={past.busy} title={several ? `Remove ${many(going.length, 'entry', 'entries')} from your history?` : 'Remove this from your history?'}
  message={counts ? `Only ${several ? 'these go' : 'this one goes'}, and it cannot be undone. What you watched is counted again from what stays, and Trakt and Jellyfin follow if they know about it.` : `Only ${several ? 'these go' : 'this one goes'}.${heard(kind) ? ' What other services know stays with them.' : ''}`}>
  {#snippet actions()}<Button label="Cancel" disabled={past.busy} onclick={() => (asks = false)} /><Button tinted danger label="Remove" busy={past.busy} whenBusy={{ label: 'Removing' }} onclick={() => void remove()} />{/snippet}
</Dialog>
