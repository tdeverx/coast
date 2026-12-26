<!-- A collection on Trakt that Coast keeps up to date. What it changes there is shown first, and nothing goes before someone says how. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Picker } from 'coastal';
  import type { ProjectionPreview } from '#lib/collection/projection.server.js';
  import { api, change } from '#lib/ui/client.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import Lines from '../Lines.svelte';
  import type { Accounts, Does } from './accounts.svelte';
  import type { Login } from './service';
  let { login, does, servers, accounts }: { login: Login; does: Does; servers: { value: string; label: string }[]; accounts: Accounts } = $props();
  const to = $derived(`providers/${login.connection!.id}`), some = $derived(does.collection.scope === 'fixed' && (does.collection.source === 'server' || does.collection.availableOnly));
  const looking = createOperation(), doing = createOperation();
  let open = $state(false), found = $state.raw<ProjectionPreview>();
  const look = async () => { if (await looking.run(async () => { found = await api<ProjectionPreview>(`${to}/collection-preview`, does.collection); })) { doing.error = ''; open = true; } };
  const approve = (choice: 'leave' | 'remove-managed' | 'replace-all' | 'clear-all') => doing.run(async () => { await change(`${to}/collection-approve`, { previewId: found!.id, choice }); open = false; await accounts.read(); });
  const settle = (workId: string, choice: 'remote' | 'coast') => doing.run(async () => {
    await api(`${to}/collection-review`, { previewId: found!.id, workId, choice });
    const rest = (all: ProjectionPreview['conflicts']) => all.filter((one) => one.workId !== workId);
    found = { ...found!, conflicts: rest(found!.conflicts), uncertain: rest(found!.uncertain) };
  });
  /** The ones someone decides by hand, each once. */
  const unsure = $derived(found ? [...new Map([...found.uncertain, ...found.conflicts].map((one) => [one.workId, one])).values()] : []);
  const keeps = $derived(found?.configuration.enabled === true);
  // by hand: as many titles as the classic interface shows
  const most = 60;
</script>

{#snippet titles(all: { title: string }[])}{#each all.slice(0, most) as { title }, i (i)}<Cell label={title} />{/each}{#if all.length > most}<Cell label={`And ${all.length - most} more`} />{/if}{/snippet}

<Lines of="trakt-collection" settings={does} disabled={!does.collects || looking.busy}>
  {#if some}<Picker icon="server" label="Which ones" options={servers} empty={servers.length ? 'None' : 'Connect a server first'} disabled={!does.collects || !does.collection.enabled || !servers.length} bind:value={() => does.collection.sourceIds, (value) => { does.collection = { ...does.collection, sourceIds: value as string[] }; }} />{/if}
  <Cell icon="eye" label="See what changes" line={looking.error ? `It didn’t load. ${looking.error}` : does.collects ? 'It counts once you said how' : 'First send your collection to Trakt'} opens disabled={!does.collects} busy={looking.busy} onclick={() => void look()} />
</Lines>

<Dialog bind:open wide busy={doing.busy} title="Your collection on Trakt" message={keeps ? 'Leave what is there, take off only what Coast once added, or make it the same as here.' : 'Coast no longer keeps it up to date. Leave what is there, take off what Coast added, or empty it.'} onclose={() => { found = undefined; }}>
  {#if found}
    {#snippet comes()}{@render titles(found!.additions)}{/snippet}
    {#snippet leaves()}{@render titles(found!.removals)}{/snippet}
    {#snippet unknown()}{@render titles(found!.unresolved.map((title) => ({ title })))}{/snippet}
    <Cells material="fill" state={doing.error || found.blocked ? 'wrong' : undefined} message={doing.error || (found.blocked ? 'Coast does not know yet what you can reach on every server, so nothing can be taken off now.' : undefined)}>
      <Cell icon="plus" label="New there" value={String(found.additions.length)} details={found.additions.length ? comes : undefined} />
      <Cell icon="minus" label="Not in your choice" value={String(found.removals.length)} details={found.removals.length ? leaves : undefined} />
      {#if found.unresolved.length}<Cell icon="info" label="Not found on Trakt" value={String(found.unresolved.length)} details={unknown} />{/if}
    </Cells>
    {#if unsure.length}
      <Cells material="fill" title="For you to say" message="Coast looks at Trakt once more before it changes them.">
        {#each unsure as { workId, title } (workId)}
          {#snippet menu()}<Cell icon="globe" label="Leave it as it is on Trakt" onclick={() => void settle(workId, 'remote')} /><Cell icon="check" label="Do what Coast says" onclick={() => void settle(workId, 'coast')} />{/snippet}
          <Cell icon="refresh" label={title} {menu} disabled={doing.busy} />
        {/each}
      </Cells>
    {/if}
    <Cells material="fill" disabled={doing.busy}>
      <Cell icon="check" label="Leave what is there" onclick={() => void approve('leave')} />
      <Cell icon="minus" label="Take off what Coast added" line={keeps ? 'Only what is no longer in your choice' : undefined} disabled={found.blocked} onclick={() => void approve('remove-managed')} />
      <Cell icon="trash" label={keeps ? 'Make it the same as here' : 'Empty it'} line="Also what you added there yourself" danger disabled={found.blocked} onclick={() => void approve(keeps ? 'replace-all' : 'clear-all')} />
    </Cells>
  {/if}
  {#snippet actions()}<Button label="Cancel" disabled={doing.busy} onclick={() => (open = false)} />{/snippet}
</Dialog>
