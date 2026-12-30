<!-- Everywhere you are signed in: when it was last here, and until when it stays signed in. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Cell, Cells, Rows, Stack } from 'coastal';
  import Again from '../../Again.svelte';
  import { asker } from '../../ask.svelte';
  import { how, moment, pictured, type Device } from './safe';
  import { safe } from './safety.svelte';
  import { day } from '../../when';
  let { who }: { who: string } = $props();
  onMount(() => { void safe.read(who); });
  const all = $derived(safe.view?.devices ?? []), live = $derived(all.filter((one) => one.live)), over = $derived(all.filter((one) => !one.live)), notes = $derived(safe.notes());
  const out = (one: Device) => safe.does(one.id, one.name, () => safe.send(`devices/${one.id}`, {}, 'DELETE'));
</script>

{#snippet line(one: Device)}
  {#snippet details()}
    {#if one.address}<Cell label="From" value={one.address} />{/if}
    <Cell label={one.live ? 'Signed in' : 'First here'} value={moment(one.since)} />
    {#if one.method}<Cell label="With" value={how[one.method]} />{/if}
    {#if one.until}<Cell label="Stays until" value={day(one.until)} />{/if}
    {#if !one.here}<Cell label={one.live ? 'Sign out' : 'Take off the list'} danger={one.live} onclick={() => void out(one)} />{/if}
  {/snippet}
  <Cell icon={pictured[one.kind]} tone={one.strange && !one.here ? 'warning' : undefined} label={one.name} line={one.here ? 'This device' : moment(one.seenAt)} busy={safe.busy === one.id} {details} />
{/snippet}

<Stack>
  {#if notes.length}<Rows label="To look at" {notes} />{/if}
  <Cells label="Signed in" state={safe.failed ? 'wrong' : undefined} message={safe.failed || undefined}>
    {#each live as one (one.id)}{@render line(one)}{:else}{#if safe.failed}<Again onretry={() => void safe.read()} />{:else}<Cell icon="laptop" label="Looking" busy />{/if}{/each}
  </Cells>
  {#if safe.view}<Cells label="Another device"><Cell icon="plus" label="Let another device in" line="With the code it shows" long opens onclick={() => (safe.lets = { code: '' })} /></Cells>{/if}
  {#if over.length}<Cells title="Has to sign in again" message="Signed out, or not used for so long that the time ran out.">{#each over as one (one.id)}{@render line(one)}{/each}</Cells>{/if}
  {#if live.length > 1}<Cells label="All of them"><Cell icon="logout" label="Sign out everywhere else" danger busy={safe.busy === 'others'} onclick={() => (asker.now = { title: 'Sign out everywhere else?', message: 'Every other device has to sign in again. Your apps keep their keys.', yes: 'Sign out', danger: true, run: () => void safe.does('others', 'Signing out', () => safe.send('devices/others')) })} /></Cells>{/if}
</Stack>
