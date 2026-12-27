<!-- The server itself: what it lets through, what it keeps, and how to look inside. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Stack } from '../../../coastal';
  import { asker } from '../ask.svelte';
  import type { Settings } from '../list.svelte';
  import Lines from '../Lines.svelte';
  import type { Running } from '../running.svelte';
  let { running, settings, disabled = false, sees, onopen }: { running: Running; settings: Settings; disabled?: boolean; sees: (area: string) => boolean; onopen: (path: string[]) => void } = $props();
  const last = $derived(running.saved[0]);
  let open = $state(false);
  const log = [{ id: 1, icon: 'warning', tone: 'warning', label: 'Trakt answered slowly', when: '18:41' }, { id: 2, icon: 'info', tone: 'info', label: 'Library read, 3 new', when: '18:00' }, { id: 3, icon: 'info', tone: 'info', label: 'Backup made', when: '03:30' }] as const;
</script>

<Stack>
  <Lines of="plays" {settings} {disabled} />
  <Lines of="vr" {settings} {disabled} />
  <Lines of="notes" {settings} {disabled} />
</Stack>
<Stack>
  <Lines of="backup" {settings} {disabled}>
    {#snippet first()}
      <Cell icon="save" label="Back up now" line={last && `Last: ${last.when}, ${last.size}`} busy={running.busy === 'backup'} {disabled} onclick={running.backUp} />
      {#if sees('automations')}<Cell icon="clock" label="When" value="Every night, 03:30" opens onclick={() => onopen(['automations'])} />{/if}
    {/snippet}
    <Cell icon="key" label="Recovery certificate" line="To open a backup on another server" opens {disabled} onclick={() => (open = true)} />
  </Lines>
  <Lines of="pictures" {settings} {disabled} />
  <Lines of="stats" {settings} {disabled} />
</Stack>
<Stack>
  <Lines of="log" {settings} {disabled}>
    <Cell icon="download" label="Download the log" {disabled} />
  </Lines>
  <Cells title="Lately">{#each log as { id, icon, tone, label, when } (id)}<Cell {icon} {tone} {label} value={when} />{/each}</Cells>
  <Lines of="develop" {settings} {disabled}>
    <Cell icon="clock" label="Time the server" line={running.timed[0] && `${running.timed[0].when}: ${running.timed[0].line}`} busy={running.busy === 'time'} {disabled} onclick={running.time} />
  </Lines>
</Stack>

<Dialog bind:open title="Recovery certificate" message="Without its private half nobody can open a backup, not even you. Keep that somewhere else than on this server.">
  <Cells material="fill"><Cell icon="file" label="Now" value="Made 2 October" /><Cell icon="upload" label="Your own"><Field kind="file" accept=".pem,.crt" placeholder="Choose" /></Cell></Cells>
  {#snippet actions()}<Button label="Done" onclick={() => (open = false)} /><Button tinted icon="plus" label="Make a new one" onclick={() => { open = false; asker.now = { title: 'Make a new certificate?', message: 'New backups then need the new one. Keep the old one for as long as you keep the backups from before.', yes: 'Make a new one', run: () => {} }; }} />{/snippet}
</Dialog>
