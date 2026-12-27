<!-- The passkeys someone has. Each opens under its own line. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Stack } from '../../../coastal';
  import type { Security } from '../security.svelte';
  let { safe }: { safe: Security } = $props();
  let open = $state(false), busy = $state(false), name = $state('');
  const add = () => safe.prove(() => { name = 'This Mac'; open = true; });
  /** The browser asks for the finger or the face itself. */
  const make = () => { if (!name.trim() || busy) return; busy = true; setTimeout(() => { safe.keep(name.trim()); busy = open = false; }, 900); };
</script>

<Stack>
  <Cells label="Your passkeys" message="Your face, finger or device PIN, in place of a password. They only work at coast.example.">
    {#each safe.passkeys as one (one.id)}
      {#snippet details()}
        <Cell label="Name"><Field required value={one.name} ondone={(name) => { if (name.trim()) one.name = name.trim(); }} /></Cell>
        <Cell label="Added" value={one.added} />
        <Cell label={safe.ways === 1 && safe.passkeys.length === 1 ? 'Your only way in' : 'Remove'} danger disabled={safe.ways === 1 && safe.passkeys.length === 1} onclick={() => safe.prove(() => safe.forget(one.id))} />
      {/snippet}
      <Cell icon="fingerprint" label={one.name} line={`Last used: ${one.used.toLowerCase()}`} {details} />
    {/each}
    <Cell icon="plus" label="Add a passkey" opens onclick={add} />
  </Cells>
</Stack>

<Dialog bind:open {busy} title="Add a passkey" message="Your browser asks for your face, finger or PIN next." onsend={make}>
  <Cells material="fill" disabled={busy}><Cell icon="fingerprint" label="Name"><Field required length={60} bind:value={name} /></Cell></Cells>
  {#snippet actions()}<Button label="Cancel" disabled={busy} onclick={() => (open = false)} /><Button tinted submit label="Add" {busy} disabled={!name.trim()} />{/snippet}
</Dialog>
