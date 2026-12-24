<!-- How the server is, what waits for a yes, and what everyone gets to read. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Picker, Stack, Switch } from '../../../coastal';
  import { another } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  import { connected } from '../services';
  let { running, sees, may, onopen }: {
    running: Running;
    /** Which tabs are there for whoever looks. */
    sees: (area: string) => boolean;
    may: (area: string) => boolean;
    onopen: (path: string[]) => void;
  } = $props();
  const on = $derived(connected.filter(({ id }) => running.services[id]).length), last = $derived(running.saved[0]);
  let open = $state(false), title = $state(''), line = $state(''), loud = $state(false), stays = $state('day');
  const start = () => { title = line = ''; loud = false; stays = 'day'; open = true; };
  const send = () => { if (!title.trim()) return; running.told.unshift({ id: another('told'), title, line, loud }); open = false; };
  const count = (many: number) => (many ? String(many) : 'None');
</script>

<Stack>
  <Cells title="Waits for you">
    {#if sees('people')}<Cell icon="friends" label="Asks for access" value={count(running.people.asked.length)} opens onclick={() => onopen(['people'])} />{/if}
    {#if sees('requests')}<Cell icon="ticket" label="Requests" value={count(running.pending.length)} opens onclick={() => onopen(['requests'])} />{/if}
    {#each running.failed as one (one.id)}
      {#snippet menu()}<Cell icon="retry" label="Try again" onclick={() => { running.failed = running.failed.filter(({ id }) => id !== one.id); }} /><Cell icon="trash" label="Let it go" danger onclick={() => { running.failed = running.failed.filter(({ id }) => id !== one.id); }} />{/snippet}
      <Cell icon="warning" tone="warning" label={one.what} line={`Did not reach ${one.on}`} value={one.when} disabled={!may('services')} {menu} />
    {/each}
  </Cells>
</Stack>
<Stack>
  <Cells title="How it is">
    <Cell icon="checkCircle" tone="success" label="Database" value="Good" />
    {#if sees('services')}<Cell icon="link" label="Services" value={`${on} of ${connected.length}`} opens onclick={() => onopen(['services'])} />{/if}
    {#if sees('server')}<Cell icon="save" label="Last backup" value={last?.when ?? 'Never'} opens onclick={() => onopen(['server'])} />{/if}
    {#if sees('automations')}<Cell icon="sparkle" label="Automations" value={running.automations.paused ? 'Paused' : 'On'} opens onclick={() => onopen(['automations'])} />{/if}
  </Cells>
</Stack>
<Stack>
  <Cells title="Told to everyone">
    {#each running.told as one (one.id)}
      {#snippet menu()}<Cell icon="trash" label="Take it down" danger onclick={() => { running.told = running.told.filter(({ id }) => id !== one.id); }} />{/snippet}
      <Cell icon={one.loud ? 'warning' : 'bell'} label={one.title} line={one.line} long disabled={!may('people')} {menu} />
    {/each}
    <Cell icon="plus" label="Tell everyone" opens disabled={!may('people')} onclick={start} />
  </Cells>
</Stack>

<Dialog bind:open title="Tell everyone" onsend={send}>
  <Cells material="fill">
    <Cell icon="uppercase" label="Title"><Field required length={80} bind:value={title} /></Cell>
    <Cell icon="list" label="More"><Field kind="lines" note="Optional" bind:value={line} /></Cell>
    <Picker icon="clock" label="Stays" options={[{ value: 'day', label: 'A day' }, { value: 'week', label: 'A week' }, { value: 'down', label: 'Until taken down' }]} bind:value={stays} />
    <Cell icon="warning" label="Important" line="Shows at once"><Switch bind:on={loud} /></Cell>
  </Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label="Tell everyone" disabled={!title.trim()} />{/snippet}
</Dialog>
