<!-- The people you ask to join, among your friends. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Picker } from '../../../coastal';
  import { another, type Mine } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  let { mine, running }: { mine: Mine; running: Running } = $props();
  const most = 3, left = $derived(most - mine.invites.filter(({ used }) => !used).length);
  let open = $state(false), name = $state(''), until = $state('30 days');
  const ends = ['7 days', '30 days', '90 days', '365 days'].map((value) => ({ value, label: value }));
  const send = () => { if (!name.trim()) return; mine.invites.push({ id: another('invite'), name, until }); open = false; };
</script>

<Cells title="Invites" message={left ? `You can invite ${left} more.` : 'An admin can give you more.'}>
  {#each mine.invites as one (one.id)}
    {#snippet menu()}
      {#if !one.used}<Cell icon="copy" label="Copy the link" onclick={() => navigator.clipboard?.writeText('https://coast.example/join/7hq2')} />{/if}
      <Cell icon="trash" label={one.used ? 'Take off the list' : 'Take it back'} danger={!one.used} onclick={() => { mine.invites = mine.invites.filter(({ id }) => id !== one.id); }} />
    {/snippet}
    <Cell icon={one.used ? 'userCheck' : 'mail'} label={one.name} value={one.used ?? (one.until && `Until ${one.until}`)} {menu} />
  {/each}
  {#if left}<Cell icon="plus" label="Invite someone" opens onclick={() => { name = ''; until = '30 days'; open = true; }} />{:else}<Cell icon="ticket" label="Ask for more" onclick={() => running.people.asked.push({ id: another('ask'), who: running.people.you, right: 'invites', value: '10', why: 'More invites' })} />{/if}
</Cells>

<Dialog bind:open title="Invite someone" onsend={send}>
  <Cells material="fill"><Cell icon="user" label="Name"><Field required bind:value={name} /></Cell><Picker icon="clock" label="For" options={ends} bind:value={until} /></Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label="Invite" disabled={!name.trim()} />{/snippet}
</Dialog>
