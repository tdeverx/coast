<!-- Another password for someone, for whoever hands it over to them. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field } from 'coastal';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { told } from '../notes/told';
  import { nameOf, type Someone } from './access';
  import { met, passwordRules } from './joining';
  import type { People } from './roster.svelte';
  let { who, people, open = $bindable(false) }: { who: Someone; people: People; open?: boolean } = $props();
  let word = $state(''), sending = createOperation();
  const name = $derived(nameOf(who)), rules = $derived(passwordRules(word)), good = $derived(met(rules));
  const send = () => { if (good) void sending.run(async () => { await people.password(who, word); open = false; told.say({ icon: 'check', tone: 'success', title: `${name} has a new password`, line: 'Hand it over' }); }); };
</script>

<Dialog bind:open busy={sending.busy} title={`A new password for ${name}`} message="They sign in again on every device, and every app they let in loses its key. Their password in Jellyfin stays." onsend={send} onclose={() => { word = sending.error = ''; }}>
  <Cells material="fill" disabled={sending.busy} state={sending.error ? 'wrong' : undefined} message={sending.error || undefined}>
    <Cell icon="key" label="New"><Field kind="password" required length={128} autocomplete="new-password" state={word && good ? 'good' : 'info'} {rules} bind:value={word} /></Cell>
  </Cells>
  {#snippet actions()}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} /><Button tinted submit label="Change" disabled={!good} busy={sending.busy} />{/snippet}
</Dialog>
