<!-- For an admin: how well a title fits their taste, worked out again on the spot, what that adds up from and what it was made from. For everyone else that is a page in the sidebar. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell, Cells, Dialog, Empty, Swap } from 'coastal';
  import { api } from '#lib/ui/client.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import type { Made } from '../badges';
  import { groupOf, madeFrom, partsOf, sampledOf, tastePath, unscored, type Match } from './words';
  let { id, name, kind, rating, onclose }: {
    id: string; name: string; kind: Made;
    /** Your own, 0.5 to 5. */
    rating?: number | null;
    onclose: () => void;
  } = $props();
  const answer = createResource<{ match: Match | null }>({ match: null });
  let open = $state(true);
  const work = () => answer.load((signal) => api(tastePath(id, kind, true), undefined, 'GET', { signal }));
  onMount(() => { void work(); return answer.dispose; });
  const { match } = $derived(answer.data);
  /** Working it out once more, with the last one still there. */
  const again = $derived(answer.ready && answer.busy);
  const shows = $derived(answer.ready ? (match?.score == null ? 'none' : 'score') : answer.error ? 'failed' : 'busy');
  const parts = $derived(match ? partsOf(match, kind) : []), from = $derived(match ? madeFrom(match) : []), sampled = $derived(match ? sampledOf(match) : []);
  const wrong = $derived(answer.ready ? answer.error || undefined : undefined);
</script>

<Dialog bind:open title={`Taste score for ${name}`} message="Worked out now, for you. It does not change what anyone sees until it is saved by the next sync." {onclose}>
  <Swap id={shows} what={shows}>
    {#snippet children(shows)}
      {#if shows === 'busy'}<Cells material="fill" label="Match"><Cell icon="sparkle" label="Checking your taste" busy /></Cells>
      {:else if shows === 'failed'}<Empty icon="sparkle" title="The taste score didn’t load" line={answer.error}><Button icon="retry" label="Try again" onclick={() => void work()} /></Empty>
      {:else}
        {#if shows === 'none'}<Empty icon="sparkle" title="No score yet" line={unscored(match, kind)} />{/if}
        {#if shows === 'score' || (rating && !groupOf(kind)) || wrong}
          <Cells material="fill" label="Match" disabled={again} state={wrong ? 'wrong' : undefined} message={wrong}>
            {#if match?.score != null}<Cell icon="sparkle" label="Match" value={`${match.score}%`} hint="50% is neutral" />{/if}
            {#if rating && !groupOf(kind)}<Cell icon="star" label="Your rating" value={String(rating)} />{/if}
          </Cells>
        {/if}
        {#if parts.length}
          <Cells material="fill" title="Adds up from" disabled={again} message={match && 'withheld' in match && match.withheld ? 'This title was left out while learning what you like.' : undefined}>
            {#each parts as { id, label, value, line } (id)}<Cell {label} {value} {line} />{/each}
          </Cells>
        {/if}
        {#if from.length}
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
    <Button label="Close" onclick={() => (open = false)} /><Button tinted icon="refresh" label="Calculate again" busy={answer.busy} whenBusy={{ label: 'Calculating' }} onclick={() => { if (!answer.busy) void work(); }} />
  {/snippet}
</Dialog>
