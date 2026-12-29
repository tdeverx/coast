<!-- The passkeys someone has. Each opens under its own line. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Cell, Cells, Field, Stack } from 'coastal';
  import { inside, moment, only } from './safe';
  import { safe } from './safety.svelte';
  import { day } from '../../when';
  let { who }: { who: string } = $props();
  onMount(() => { if (!safe.view) void safe.read(who); });
  const view = $derived(safe.view), last = $derived(!!view && only(view, 'passkeys')), adds = $derived(!!view?.passkeysWork && safe.browser);
  const rename = (id: string, before: string, name: string) => { if (name.trim() && name.trim() !== before) void safe.does(id, 'Its name', () => safe.send(`passkeys/${id}`, { name: name.trim() })); };
</script>

<Stack>
  <Cells label="Your passkeys" message={!view ? undefined : adds ? `Your face, finger or device PIN, in place of a password. They only work at ${location.hostname}.` : view.passkeysWork ? 'This browser has no passkeys.' : 'Passkeys need Coast to be open over https, at its own address.'}>
    {#if !view}<Cell icon="fingerprint" label="Looking" busy />{/if}
    {#each view?.passkeys ?? [] as one (one.id)}
      {#snippet details()}
        <Cell label="Name"><Field required length={60} autocomplete="off" value={one.name} ondone={(name) => rename(one.id, one.name, name)} /></Cell>
        <Cell label="Added" value={day(one.createdAt)} />
        {#if one.host !== location.hostname}<Cell label="For" value={one.host} />{/if}
        <Cell label={last ? 'Your only way in' : 'Remove'} danger disabled={last} onclick={() => safe.sure(one.id, 'Your passkey', () => safe.send(`passkeys/${one.id}`, {}, 'DELETE'))} />
      {/snippet}
      <Cell icon="fingerprint" label={one.name} line={one.lastUsedAt ? `Last used ${inside(moment(one.lastUsedAt)).replace(/^now$/, 'just now')}` : 'Not used yet'} busy={safe.busy === one.id} {details} />
    {/each}
    {#if adds}<Cell icon="plus" label="Add a passkey" busy={safe.busy === 'add'} onclick={safe.addPasskey} />{/if}
  </Cells>
</Stack>
