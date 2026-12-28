<!-- The server itself: what it lets through, what it keeps, and how to look inside. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Stack } from 'coastal';
  import { message } from '#lib/ui/client.js';
  import { lines } from './backups';
  import Lines from '../Lines.svelte';
  import type { Server } from './installation.svelte';
  let { settings, onopen }: { settings: Server; onopen: (id: string) => void } = $props();
  const backups = $derived(settings.backups), locked = $derived(!!backups?.policy.recipient);
  // While one is made it is looked at every few seconds, as in the classic interface.
  $effect(() => { if (!settings.backingUp) return; const timer = setInterval(() => { if (!document.hidden) void settings.look(); }, 3000); return () => clearInterval(timer); });

  let open = $state(false), chosen = $state(''), saving = $state(false), wrong = $state('');
  const show = () => { chosen = wrong = ''; open = true; };
  const save = async () => {
    if (!chosen || saving) return;
    saving = true; wrong = '';
    try { await settings.certify(chosen); open = false; } catch (cause) { wrong = message(cause); } finally { saving = false; }
  };
</script>

<Stack>
  <Lines of="plays" {settings} />
  <Lines of="vr" {settings} />
  <Lines of="notes" {settings} />
  <Cells title="Email"><Cell icon="mail" label="Mail server" line="For codes, invites and new devices" opens onclick={() => onopen('mail')} /></Cells>
  <Cells title="News"><Cell icon="chat" label="Write to everyone" line="In Coast, and by email" opens onclick={() => onopen('write')} /></Cells>
</Stack>
<Stack>
  <Lines of="backup" {settings}>
    {#snippet first()}<Cell icon="save" label="Back up now" line={backups && lines(backups)} long busy={settings.backingUp} disabled={!backups?.available || !locked} onclick={settings.backUp} />{/snippet}
    <Cell icon="key" label="Recovery certificate" line="To open a backup on another server" opens disabled={!backups?.available} onclick={show} />
  </Lines>
  <Lines of="pictures" {settings} />
  <Lines of="stats" {settings} />
</Stack>
<Stack>
  <Lines of="log" {settings}><Cell icon="download" label="Download the log" href="/api/v1/diagnostics?download" /></Lines>
  <Lines of="develop" {settings} />
</Stack>

<Dialog bind:open title="Recovery certificate" busy={saving} message="Without its private half nobody can open a backup, not even you. Keep that somewhere else than on this server." onsend={save}>
  <Cells material="fill" message={wrong || undefined} state={wrong ? 'wrong' : undefined}>
    <Cell icon="file" label="Now" value={locked ? 'There is one' : 'None yet'} />
    <Cell icon="upload" label={locked ? 'Another one' : 'Yours'}><Field kind="file" accept=".pem,.crt,.cer" onfiles={(files) => void files[0]?.text().then((text) => { chosen = text; wrong = ''; })} /></Cell>
  </Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label="Use this one" disabled={!chosen} busy={saving} />{/snippet}
</Dialog>
