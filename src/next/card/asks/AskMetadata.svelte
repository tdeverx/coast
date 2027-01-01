<!-- What an admin writes over what the providers say about a title, for everyone. A locked line cannot be changed by anyone for themselves. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Swap, Switch, written as shortly } from 'coastal';
  import Trouble from '../../Trouble.svelte';
  import { artworkHref } from '../../artwork/choose';
  import { api, change } from '#lib/ui/client.js';
  import { displayLabel } from '#lib/ui/labels.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import type { Made } from '../badges';
  import { locked, writtenBody, writtenOf, type Edited, type Written } from './words';
  let { id, name, kind, onclose }: { id: string; name: string; kind: Made; onclose: () => void } = $props();
  const screens: Made[] = ['film', 'series', 'season', 'episode', 'collection'];
  const now = createResource<Edited>({}), saving = createOperation();
  let open = $state(true), written = $state<Written>(writtenOf({}));
  const load = async () => { const answer = await now.load((signal) => api(`media/${id}/metadata`, undefined, 'GET', { signal })); if (answer) written = writtenOf(answer); };
  onMount(() => { void load(); return now.dispose; });
  const lock = (what: string) => ({ get on() { return written.locks.includes(what); }, set on(on) { written.locks = locked(written.locks, what, on); } });
  const title = lock('title'), art = lock('posterPath'), wide = lock('backdropPath');
  // Nothing is written before what stands there now has come, or it would be lost.
  const waits = $derived(!now.ready || saving.busy);
  const save = async () => { if (now.ready && await saving.run(() => change(`media/${id}/metadata`, writtenBody($state.snapshot(written))))) open = false; };
</script>

<Dialog bind:open busy={saving.busy} title={`Edit ${name}`} message="For everyone. What the providers say is kept under it, and comes back when a line is emptied." {onclose} onsend={() => void save()}>
  <Swap id={now.error ? 'failed' : 'here'} what={{ failed: now.error }}>
    {#snippet children({ failed })}
      {#if failed}<Trouble dialog line={failed} onretry={() => void load()} />
      {:else}
        <Cells material="fill" title="Words" disabled={waits}>
          <Cell icon="uppercase" label="Title" busy={now.busy}><Field bind:value={written.name} placeholder={name} /></Cell>
          <Cell icon="shield" label="Lock title" line="Nobody changes it for themselves" long><Switch bind:on={title.on} /></Cell>
          <Cell icon="info" label="Overview" busy={now.busy}><Field kind="lines" bind:value={written.story} placeholder="Optional" /></Cell>
        </Cells>
        <Cells material="fill" title="Pictures" disabled={waits} state={saving.error ? 'wrong' : undefined} message={saving.error || undefined}>
          {#if screens.includes(kind)}<Cell icon="grid" label="Choose artwork" line="From everything there is, on a canvas" opens href={artworkHref(id)} onclick={() => (open = false)} />{/if}
          <Cell icon="image" label="Poster" busy={now.busy}><Field kind="url" bind:value={written.poster} placeholder="Optional" /></Cell>
          <Cell icon="shield" label="Lock poster"><Switch bind:on={art.on} /></Cell>
          <Cell icon="image" label="Backdrop" busy={now.busy}><Field kind="url" bind:value={written.backdrop} placeholder="Optional" /></Cell>
          <Cell icon="shield" label="Lock backdrop"><Switch bind:on={wide.on} /></Cell>
        </Cells>
        {#if now.data.snapshots?.length}
          <Cells material="fill" title="From the providers">
            {#each now.data.snapshots as { provider, updatedAt } (provider)}<Cell icon="server" label={displayLabel(provider)} value={shortly(new Date(updatedAt), { day: 'numeric', month: 'short' })} />{/each}
          </Cells>
        {/if}
      {/if}
    {/snippet}
  </Swap>
  {#snippet actions()}<Button label="Cancel" disabled={saving.busy} onclick={() => (open = false)} /><Button tinted submit label="Save" disabled={!now.ready} busy={saving.busy} whenBusy={{ label: 'Saving' }} />{/snippet}
</Dialog>
