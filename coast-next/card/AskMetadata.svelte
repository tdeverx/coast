<!-- What an admin writes over what the providers say about a title, for everyone. A locked line cannot be changed by anyone for themselves. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Switch } from '../../coastal';
  import { SNAPSHOTS } from './acts';
  import type { Made } from './badges';
  import { mine, type Yours } from './yours.svelte';
  let { name, id, now, onclose }: { name: string; id: string; kind: Made; now: Yours; onclose: () => void } = $props();
  const at = untrack(() => now);
  let open = $state(true);
  const was = at.written;
  let called = $state(was?.name ?? ''), story = $state(was?.story ?? ''), poster = $state(was?.poster ?? ''), backdrop = $state(was?.backdrop ?? ''), locked = $state(was?.locked ?? []);
  const lock = (what: string) => ({ get on() { return locked.includes(what); }, set on(on) { locked = on ? [...locked, what] : locked.filter((one) => one !== what); } });
  const title = lock('name'), art = lock('poster'), wide = lock('backdrop');
  const save = () => { mine.set(id, { written: { name: called || undefined, story: story || undefined, poster: poster || undefined, backdrop: backdrop || undefined, locked } }); open = false; };
</script>

<Dialog bind:open title={`Edit ${name}`} message="For everyone. What the providers say is kept under it, and comes back when a line is emptied." {onclose} onsend={save}>
  <Cells material="fill" title="Words">
    <Cell icon="info" label="Title"><Field bind:value={called} placeholder={name} note="Optional" /></Cell>
    <Cell icon="shield" label="Lock title" line="Nobody changes it for themselves"><Switch bind:on={title.on} /></Cell>
    <Cell icon="info" label="Overview"><Field kind="lines" bind:value={story} note="Optional" /></Cell>
  </Cells>
  <Cells material="fill" title="Pictures">
    <Cell icon="image" label="Poster"><Field kind="url" bind:value={poster} placeholder="https://" note="Optional" /></Cell>
    <Cell icon="shield" label="Lock poster"><Switch bind:on={art.on} /></Cell>
    <Cell icon="image" label="Backdrop"><Field kind="url" bind:value={backdrop} placeholder="https://" note="Optional" /></Cell>
    <Cell icon="shield" label="Lock backdrop"><Switch bind:on={wide.on} /></Cell>
  </Cells>
  <Cells material="fill" title="From the providers">
    {#each SNAPSHOTS as { from, when } (from)}<Cell icon="server" label={from} value={when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} />{/each}
  </Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label="Save" />{/snippet}
</Dialog>
