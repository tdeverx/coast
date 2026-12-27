<!-- One service: how it is connected, and what it then does. The same page for your own account and for the server. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Cell, Cells, Field, Stack } from '../../coastal';
  import { asker } from './ask.svelte';
  import Lines from './Lines.svelte';
  import type { Values } from './list.svelte';
  import type { Service } from './services';
  let { service, on, settings, disabled = false, onchange, more, last }: {
    service: Service;
    on: boolean;
    settings: Values;
    disabled?: boolean;
    onchange: (on: boolean) => void;
    /** More about the connection, once there is one. */
    more?: Snippet;
    /** A column of its own, after what it does. */
    last?: Snippet;
  } = $props();
  let checking = $state(false), said = $state('');
  const check = () => { checking = true; said = ''; setTimeout(() => { checking = false; said = 'Works'; }, 900); };
</script>

<Stack>
  {#if on}
    <Cells title="Connection">
      <Cell icon="checkCircle" tone="success" label="Connected" line={service.by ? `Through ${service.by}` : service.as} value={service.seen} />
      {#each service.asks as { id, label, icon, kind, note } (id)}<Cell {icon} {label}><Field {kind} {note} {disabled} placeholder={kind === 'password' ? 'Kept, type a new one' : undefined} value={kind === 'url' && id === 'address' ? `https://${service.id}.example` : ''} autocomplete="off" /></Cell>{/each}
      <Cell icon="refresh" label="Check it now" value={said} busy={checking} {disabled} onclick={check} />
      {@render more?.()}
      {#if !service.by}<Cell icon="close" label="Disconnect" danger {disabled} onclick={() => (asker.now = { title: `Disconnect ${service.name}?`, message: 'What came from it stays in Coast. Nothing new comes in or goes out.', yes: 'Disconnect', danger: true, run: () => onchange(false) })} />{/if}
    </Cells>
  {:else if service.asks.length}
    <Stack onsend={() => onchange(true)}>
      <Cells title="Connect" {disabled}>{#each service.asks as { id, label, icon, kind, note, hint } (id)}<Cell {icon} {label}><Field {kind} {note} required={!note} placeholder={hint} autocomplete="off" /></Cell>{/each}</Cells>
      <Button tinted submit wide label={`Connect ${service.name}`} {disabled} />
    </Stack>
  {:else}
    <Cells title="Connect" message={service.by ? `Comes with your ${service.by} account.` : `You sign in at ${service.name} and come back here.`}><Cell icon="link" label={`Connect ${service.name}`} opens {disabled} onclick={() => onchange(true)} /></Cells>
  {/if}
</Stack>
{#if on && service.groups.length}<Stack>{#each service.groups as { id } (id)}<Lines of={id} {settings} {disabled} />{/each}</Stack>{/if}
{#if on && last}{@render last()}{/if}
