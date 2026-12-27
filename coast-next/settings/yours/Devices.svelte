<!-- Everywhere you are signed in: when it was last here, and until when it stays signed in. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../../coastal';
  import { asker } from '../ask.svelte';
  import type { Device, Security } from '../security.svelte';
  let { safe }: { safe: Security } = $props();
  const sorted = $derived([...safe.active].sort((one, other) => Number(!!other.here) - Number(!!one.here) || Number(!!other.odd) - Number(!!one.odd)));
</script>

{#snippet line(one: Device)}
  {#snippet details()}
    <Cell label="Near" value={one.near} />
    <Cell label="Signed in" value={one.since} />
    <Cell label="With" value={one.by} />
    <Cell label="Stays until" value={one.until ?? 'Over'} />
    {#if !one.here}<Cell label={one.until ? 'Sign out' : 'Take off the list'} danger={!!one.until} onclick={() => safe.out(one.id)} />{/if}
  {/snippet}
  <Cell icon={one.icon} tone={one.odd ? 'warning' : undefined} label={one.name} line={one.here ? 'This device' : `${one.seen}, ${one.near}`} {details} />
{/snippet}

<Stack>
  <Cells label="Signed in">{#each sorted as one (one.id)}{@render line(one)}{/each}</Cells>
  {#if safe.over.length}<Cells title="Has to sign in again" message="Not used for a while, so their time ran out.">{#each safe.over as one (one.id)}{@render line(one)}{/each}</Cells>{/if}
  {#if safe.active.length > 1}<Cells label="All of them"><Cell icon="logout" label="Sign out everywhere else" danger onclick={() => (asker.now = { title: 'Sign out everywhere else?', message: 'Every other device has to sign in again. Your apps keep their keys.', yes: 'Sign out', danger: true, run: safe.alone })} /></Cells>{/if}
</Stack>
