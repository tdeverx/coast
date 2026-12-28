<!-- How well a title fits someone's taste, and what that adds up from. An admin can work it out again and sees what it was made from. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell, Cells, Dialog, Empty, Swap } from 'coastal';
  import { api } from '#lib/ui/client.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import type { Made } from '../badges';
  import { groupOf, madeFrom, partsOf, sampledOf, tastePath, unscored, type Match } from './words';
  let { id, name, kind, rating, card, admin = false, onclose }: {
    id: string; name: string; kind: Made;
    /** Your own, 0.5 to 5. */
    rating?: number | null;
    /** What the card said, for when it says something else by now. */
    card?: number;
    /** Worked out on the spot, with what it was made from. */
    admin?: boolean;
    onclose: () => void;
  } = $props();
  const answer = createResource<{ match: Match | null }>({ match: null });
  let open = $state(true);
  const work = () => answer.load((signal) => api(tastePath(id, kind, admin), undefined, 'GET', { signal }));
  onMount(() => { void work(); return answer.dispose; });
  const { match } = $derived(answer.data);
  /** Working it out once more, with the last one still there. */
  const again = $derived(answer.ready && answer.busy);
  const shows = $derived(answer.ready ? (match?.score == null ? 'none' : 'score') : answer.error ? 'failed' : 'busy');
  const parts = $derived(match ? partsOf(match, kind) : []), from = $derived(match ? madeFrom(match) : []), sampled = $derived(match ? sampledOf(match) : []);
  const wrong = $derived(answer.ready ? answer.error || undefined : undefined);
  const about = $derived(wrong ?? (card !== undefined && match?.score != null && card !== match.score ? `Its card said ${card}%. This is from your taste as it is now.` : undefined));
</script>

<Dialog bind:open title={`Taste score for ${name}`} message={admin ? 'Worked out now, for you. It does not change what anyone sees until it is saved by the next sync.' : 'From what you watched, rated and dropped. It changes as you do.'} {onclose}>
  <Swap id={shows} what={shows}>
    {#snippet children(shows)}
      {#if shows === 'busy'}<Cells material="fill" label="Match"><Cell icon="sparkle" label="Checking your taste" busy /></Cells>
      {:else if shows === 'failed'}<Empty icon="sparkle" title="The taste score didn’t load" line={answer.error}><Button icon="retry" label="Try again" onclick={() => void work()} /></Empty>
      {:else}
        {#if shows === 'none'}<Empty icon="sparkle" title="No score yet" line={unscored(match, kind)} />{/if}
        {#if shows === 'score' || (rating && !groupOf(kind)) || about}
          <Cells material="fill" label="Match" disabled={again} state={wrong ? 'wrong' : undefined} message={about}>
            {#if match?.score != null}<Cell icon="sparkle" label="Match" value={`${match.score}%`} hint="50% is neutral" />{/if}
            {#if rating && !groupOf(kind)}<Cell icon="star" label="Your rating" value={String(rating)} />{/if}
          </Cells>
        {/if}
        {#if parts.length}
          <Cells material="fill" title="Adds up from" disabled={again} message={match && 'withheld' in match && match.withheld ? 'This title was left out while learning what you like.' : undefined}>
            {#each parts as { id, label, value, line } (id)}<Cell {label} {value} {line} />{/each}
          </Cells>
        {/if}
        {#if admin && from.length}
          <Cells material="fill" title="Made from" disabled={again}>
            {#each from as { id, label, value, line } (id)}<Cell {label} {value} {line} />{/each}
            <Cell label="Worked out" value="Just now" />
          </Cells>
        {/if}
        {#if sampled.length}
          <Cells material="fill" title="Titles compared" disabled={again}>{#each sampled as { id, label, value, line } (id)}<Cell {label} {value} {line} />{/each}</Cells>
        {/if}
      {/if}
    {/snippet}
  </Swap>
  {#snippet actions()}
    {#if admin}<Button label="Close" onclick={() => (open = false)} /><Button tinted icon="refresh" label="Calculate again" busy={answer.busy} whenBusy={{ label: 'Calculating' }} onclick={() => { if (!answer.busy) void work(); }} />
    {:else}<Button tinted label="Done" onclick={() => (open = false)} />{/if}
  {/snippet}
</Dialog>
