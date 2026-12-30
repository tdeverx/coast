<!-- What everyone in a group can do. Nothing counts until it is saved, and before that it says who it changes. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker, Stack } from 'coastal';
  import type { InviteDefaults } from '#lib/auth/invites.js';
  import { rightOf, type Hours, type Right, type RightValue, type Sheet } from '#lib/auth/rights.js';
  import { message } from '#lib/ui/client.js';
  import { asker } from '../ask.svelte';
  import { accounts, blank, changesLine, differs, held, heldLine, lines, nameOf, newLine, refuses, sheetOf, withAccount, type Group } from './access';
  import type { Effect, People } from './roster.svelte';
  import RightLine from './RightLine.svelte';
  let { group, people, hours, onpath, onmade, ongone }: {
    /** Without one, this makes a new one. */
    group?: Group;
    people: People;
    /** Draws the hours they can play in, for whoever has a way to change them. */
    hours?: Snippet<[value: Hours, disabled: boolean, onchange: (value: Hours) => void]>;
    onpath: (path: string[]) => void;
    /** The new one is there, under this ID. */
    onmade: (id: string) => void;
    /** It was deleted. */
    ongone: () => void;
  } = $props();
  const kept = $derived(group ? sheetOf(group) : blank());
  let next: Sheet = $state.raw(untrack(() => kept)), name = $state(untrack(() => group?.name ?? '')), wrong = $state('');
  let looking = $state(false), open = $state(false), saving = $state(false), no = $state(''), found: { version: string; effects: Effect[] } = $state.raw({ version: '', effects: [] });

  const off = $derived(!people.may.change), changed = $derived(name !== (group?.name ?? '') || differs(next, kept)), inside = $derived(group ? people.inside(group.id) : []);
  const { account, serverId } = $derived(next.defaults), jellyfin = $derived(account !== 'coast');
  const server = $derived(people.servers.find(({ id }) => id === (serverId ?? group?.serverId))), authority = $derived(next.defaults.connectionId ?? server?.authorityId), ready = $derived(people.servers.filter(({ authorityId }) => authorityId));
  $effect(() => untrack(() => void people.serve()));
  $effect(() => { if (authority) untrack(() => void people.seek(authority)); });

  const reset = () => { next = kept; name = group?.name ?? ''; wrong = ''; };
  const set = (right: Right, value: RightValue) => { next = right.write(next, value); wrong = ''; };
  const different = (right: Right) => JSON.stringify(right.read(next)) !== JSON.stringify(right.read(kept));
  const kinds = $derived(accounts.map((one) => ({ ...one, disabled: one.value !== 'coast' && one.value !== account && !ready.length && !serverId })));
  const as = (to: InviteDefaults['account']) => { next = withAccount(next, to, serverId ?? group?.serverId ?? ready[0]?.id); wrong = ''; };
  const look = async () => { found = await people.weigh(name, next, group?.id); };
  /** Says first who it changes. */
  const ask = async () => {
    if (looking || !name.trim()) return;
    wrong = refuses(next) ?? '';
    if (wrong) return;
    looking = true;
    // Nobody is in a new one, so it changes nobody and there is nothing to say first.
    try { await look(); no = ''; if (group) open = true; else { await save(); wrong = no; } } catch (cause) { wrong = message(cause); } finally { looking = false; }
  };
  const save = async () => {
    if (saving) return;
    saving = true; no = '';
    try {
      const id = await people.save(name, next, found.version, group?.id);
      open = false;
      if (group) reset(); else onmade(id);
    } catch (cause) {
      no = message(cause);
      // Someone may have changed it meanwhile, so what is shown is looked at again.
      await look().catch(() => {});
    } finally { saving = false; }
  };
  const remove = (group: Group) => { asker.now = { title: `Delete ${group.name}?`, message: inside.length ? 'Whoever is in it keeps what they have, without a group.' : 'Nobody is in it, so nobody loses anything.', yes: 'Delete', danger: true, run: () => void people.drop(group.id, group.name).then((gone) => { if (gone) ongone(); }) }; };
</script>

<!-- Where the page ends, as with every form. -->
{#snippet end()}<Stack across="wrap"><Button icon="undo" label="Undo" disabled={!changed} onclick={reset} /><Button tinted icon="check" label="Save" disabled={!changed || !name.trim()} busy={looking || (saving && !open)} opens={group ? 'dialog' : undefined} onclick={ask} /></Stack>{/snippet}

<Stack>
  <Cells label={group?.name ?? 'New group'} state={wrong ? 'wrong' : undefined} message={wrong || (off ? 'You can look, but not change this.' : undefined)}>
    <Cell icon="uppercase" label="Name"><Field length={80} required readonly={off} placeholder="Friends" bind:value={name} /></Cell>
    <Picker icon="server" label="Jellyfin account" disabled={off} options={kinds} bind:value={() => account, (to) => as(to as InviteDefaults['account'])} />
    {#if jellyfin && (ready.length > 1 || server)}<Picker icon="server" label="Jellyfin server" disabled={off || ready.length < 2} options={(ready.length ? ready : people.servers).map(({ id, name }) => ({ value: id, label: name }))} bind:value={() => serverId ?? group?.serverId ?? undefined, (to) => { next = withAccount(next, account, to as string); }} />{/if}
  </Cells>
  {#if group}
    <Cells title="In this group">
      {#if !inside.length}<Cell icon="friends" label="Nobody yet" />{/if}
      {#each inside as one (one.id)}<Cell icon="user" art={one.avatar ?? undefined} label={nameOf(one)} value={one.exceptions ? 'Something of their own' : undefined} opens onclick={() => onpath(['person', one.id])} />{/each}
    </Cells>
    {#if !off}<Cells label="The group itself"><Cell icon="trash" label="Delete group" danger onclick={() => remove(group)} /></Cells>{/if}
  {/if}
  {#each lines(jellyfin) as { name: section, rights }, i (section)}
    {#if section === 'Hours' && hours}{@render hours(rightOf('hours')!.read(next) as Hours, off, (value) => set(rightOf('hours')!, value))}
    {:else}<Cells title={section} message={i === 0 ? (held(next) ? heldLine : newLine) : section === 'Libraries' ? 'Only for accounts Coast made in Jellyfin.' : undefined}>
        {#each rights as right (right.id)}<RightLine {right} value={right.read(next)} server libraries={people.libraries(authority)} names={people.names} disabled={off} onreset={!off && different(right) ? () => set(right, right.read(kept)) : undefined} onchange={(value) => set(right, value)} />{/each}
      </Cells>{/if}
  {/each}
  {#if !off}{@render end()}{/if}
</Stack>

<Dialog bind:open busy={saving} title={found.effects.length ? `This changes ${found.effects.length} of ${inside.length} people` : 'This changes nobody now'} message={inside.length > found.effects.length && found.effects.length ? 'Whoever has something of their own keeps it.' : undefined}>
  {#if found.effects.length || no}<Cells material="fill" label="Who it changes" state={no ? 'wrong' : undefined} message={no || undefined}>
      {#each found.effects as { id, username, changes } (id)}{@const one = people.one(id)}<Cell icon="user" art={one?.avatar ?? undefined} label={one ? nameOf(one) : username} long line={changesLine(changes, people.names)} />
      {:else}<Cell icon="friends" label="Nobody" />{/each}
    </Cells>{/if}
  {#snippet actions()}<Button label="Cancel" disabled={saving} onclick={() => (open = false)} /><Button tinted label="Save" busy={saving} onclick={() => void save()} />{/snippet}
</Dialog>
