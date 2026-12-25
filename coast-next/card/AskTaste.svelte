<!-- How well a title fits someone's taste, and what that adds up from. An admin can work it out again and sees what it was made from. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog } from '../../coastal';
  import { TASTE } from './acts';
  import type { Made } from './badges';
  import type { Yours } from './yours.svelte';
  let { name, now, admin = false, onclose }: { name: string; id: string; kind: Made; now: Yours; /** Worked out on the spot, with what it was made from. */ admin?: boolean; onclose: () => void } = $props();
  let open = $state(true), busy = $state(false), again = $state(false);
  const score = $derived(now.match ?? 82);
  /** Stands in for a server that takes a moment. */
  const work = () => { busy = true; setTimeout(() => { busy = false; again = true; }, 1600); };
</script>

<Dialog bind:open {busy} title={`Taste score for ${name}`} message={admin ? 'Worked out now, for you. It does not change what anyone sees until it is saved by the next sync.' : 'From what you watched, rated and dropped. It changes as you do.'} {onclose}>
  <Cells material="fill" disabled={busy}>
    <Cell icon="sparkle" label="Match" value={`${score}%`} />
    {#if now.rating}<Cell icon="star" label="Your rating" value={String(now.rating)} />{/if}
  </Cells>
  <Cells material="fill" title="Adds up from" disabled={busy}>
    {#each TASTE.parts as { label, value } (label)}<Cell {label} {value} />{/each}
  </Cells>
  {#if admin}
    <Cells material="fill" title="Made from" disabled={busy}>
      {#each TASTE.from as { label, value } (label)}<Cell {label} value={label === 'Worked out' && !again ? 'With the last sync' : value} />{/each}
    </Cells>
  {/if}
  {#snippet actions()}
    {#if admin}<Button label="Close" disabled={busy} onclick={() => (open = false)} /><Button tinted icon="refresh" label="Calculate again" {busy} whenBusy={{ label: 'Calculating' }} onclick={work} />
    {:else}<Button tinted label="Done" onclick={() => (open = false)} />{/if}
  {/snippet}
</Dialog>
