<!-- Every invite that went out, the ones asked for, and what came of them. A page of the sidebar. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Segmented, Stack } from 'coastal';
  import { about, funnel, nameOf, statuses, usedOf, type Which } from './joining';
  import Until from '../settings/backstage/Until.svelte';
  import type { Joining } from './joined.svelte';
  let { joining, onopen, oninvite }: { joining: Joining; onopen: (id: string) => void; oninvite: () => void } = $props();
  const { found, which } = $derived(joining), groups = $derived(joining.groups.data ?? []), came = $derived(joining.came.data && funnel(joining.came.data.funnel));
  $effect(() => untrack(() => { void joining.found.load(); void joining.came.load(); void joining.groups.load(); return joining.found.watch(() => void joining.came.load()); }));
  const narrowed = $derived(!!which.by || !!which.group || which.soon);
</script>

{#snippet narrow()}
  <Cell heading label="From" />
  <Cell label="Anyone" keeps pressed={!which.by} onclick={() => joining.look({ by: '' })} />
  {#each joining.senders as name (name)}<Cell label={name} keeps pressed={which.by === name} onclick={() => joining.look({ by: name })} />{/each}
  <Cell heading label="Group" />
  <Cell label="Any" keeps pressed={!which.group} onclick={() => joining.look({ group: '' })} />
  {#each groups as one (one.id)}<Cell label={one.name} keeps pressed={which.group === one.id} onclick={() => joining.look({ group: one.id })} />{/each}
  <Cell heading label="Ends" />
  <Cell label="Any time" keeps pressed={!which.soon} onclick={() => joining.look({ soon: false })} />
  <Cell label="Within a week" keeps pressed={which.soon} onclick={() => joining.look({ soon: true })} />
{/snippet}
{#snippet end()}
  <Stack across="wrap">
    <Segmented label="Which invites" options={statuses.map(({ value, label }) => ({ value, label }))} bind:value={() => which.status as string, (to) => joining.look({ status: to as Which['status'] })} />
    <Button bare icon="filter" label={narrowed ? 'Narrowed down' : 'Narrow down'} news={narrowed} menu={narrow} />
  </Stack>
{/snippet}
<Stack>
  {@render end()}
  <Until stage={found.stage} what="The invites" again={() => void found.load()}><Stack>
  <Cells label="Invites">
    {#if !found.items.length && !found.next}<Cell icon="check" label={narrowed || which.status !== 'all' ? 'None like that' : 'None yet'} />{/if}
    {#each found.items as one (one.id)}<Cell icon="mail" tone={one.hasSetupFailure ? 'warning' : undefined} label={nameOf(one)} line={about(one)} value={usedOf(one)} opens onclick={() => onopen(one.id)} />{/each}
    {#if found.next}<Cell icon="down" label="Show more" busy={found.busy} onclick={found.more} />{/if}
  </Cells>
    <Cells label="New"><Cell icon="plus" label="Invite someone" opens onclick={oninvite} /></Cells>
    {#if came}
      <Cells title="Last 30 days">
        <Cell icon="mail" label="Sent" value={String(came.sent)} />
        <Cell icon="user" label="Joined" value={String(came.joined)} />
        <Cell icon="userCheck" label="Ready" value={String(came.ready)} />
        <Cell icon="warning" label="Failed setups" value={String(came.failed)} />
      </Cells>
    {/if}
  </Stack></Until>
</Stack>
