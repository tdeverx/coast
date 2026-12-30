<!-- Who lives in someone's home without an account of their own. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells } from 'coastal';
  import Again from '../Again.svelte';
  import type { Homes } from '../settings/yours/homes.svelte';
  import { about } from '../settings/yours/living';
  let { homes, onopen }: { homes: Homes; onopen: (id: string) => void } = $props();
  $effect(() => { const home = homes; untrack(() => void home.read(home.owner)); });
</script>

<Cells title="Their home" state={homes.failed ? 'wrong' : undefined} message={homes.failed || undefined}>
  {#each homes.profiles as one (one.id)}<Cell icon="user" art={one.artwork?.image} label={one.name} line={about(one)} opens onclick={() => onopen(one.id)} />{/each}
  {#if homes.failed}<Again busy={homes.busy} onretry={() => void homes.read()} />
  {:else if !homes.ready}<Cell icon="home" label="Looking" busy />{/if}
</Cells>
