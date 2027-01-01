<!-- The server's backups: one now, how many are kept, when the next is made and what they are locked with. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field } from 'coastal';
  import { message } from '#lib/ui/client.js';
  import { lines } from './backups';
  import Lines from '../Lines.svelte';
  import type { Server } from './installation.svelte';
  let { settings, onauto }: { settings: Server; /** To when it runs by itself, for whoever gets there. */ onauto?: () => void } = $props();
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

<Lines of="backup" alone {settings}>
  {#snippet first()}
    {#if backups?.available && locked}<Cell icon="save" label="Back up now" line={lines(backups)} long busy={settings.backingUp} onclick={settings.backUp} />
    {:else if backups}<Cell icon="info" label="Not set up yet" line={lines(backups)} long />{/if}
    {#if onauto}<Cell icon="clock" label="When it runs" opens onclick={onauto} />{/if}
  {/snippet}
  <Cell icon="key" label="Recovery certificate" line="To open a backup on another server" opens disabled={!backups?.available} onclick={show} />
</Lines>

<Dialog bind:open title="Recovery certificate" busy={saving} message="Without its private half nobody can open a backup, not even you. Keep that somewhere else than on this server." onsend={save}>
  <Cells material="fill" message={wrong || undefined} state={wrong ? 'wrong' : undefined}>
    <Cell icon="file" label="Now" value={locked ? 'There is one' : 'None yet'} />
    <Cell icon="upload" label={locked ? 'Another one' : 'Yours'}><Field kind="file" accept=".pem,.crt,.cer" onfiles={(files) => void files[0]?.text().then((text) => { chosen = text; wrong = ''; })} /></Cell>
  </Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label="Use this one" disabled={!chosen} busy={saving} />{/snippet}
</Dialog>
