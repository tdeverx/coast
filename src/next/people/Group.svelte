<!-- What everyone in a group can do, and Everyone, the group everyone is in. Nothing counts until it is saved, and before that it says who it changes. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker, Stack } from 'coastal';
  import type { InviteDefaults } from '#lib/auth/invites.js';
  import { rightOf, sameValue, type Hours, type Right, type RightValue } from '#lib/auth/rights.js';
  import { message } from '#lib/ui/client.js';
  import { asker } from '../ask.svelte';
  import { accounts, blank, changesLine, comesTo, differs, every, held, heldLine, leaving, lines, nameOf, newLine, people as many, refuses, saying, sheetOf, withAccount, type Draft, type Group, type Library } from './access';
  import Finer from './Finer.svelte';
  import type { Effect, People } from './roster.svelte';
  import RightLine from './RightLine.svelte';
  let { group, everyone = false, people, finer = false, hours, onpath, onmade, ongone }: {
    /** Without one, this makes a new one. */
    group?: Group;
    /** It is Everyone: nobody makes it, deletes it or chooses who is in it. */
    everyone?: boolean;
    people: People;
    /** The page with the rest of what Jellyfin can do. */
    finer?: boolean;
    /** Draws the hours they can play in, for whoever has a way to change them. */
    hours?: Snippet<[value: Hours, disabled: boolean, onchange: (value: Hours) => void, everyone?: { on: boolean; onchange: (on: boolean) => void }]>;
    onpath: (path: string[]) => void;
    /** The new one is there, under this ID. */
    onmade?: (id: string) => void;
    /** It was deleted. */
    ongone?: () => void;
  } = $props();
  const key = $derived(everyone ? 'everyone' : group?.id ?? 'new'), kept: Draft = $derived(everyone ? people.base : group ? { name: group.name, sheet: sheetOf(group), open: group.open } : { name: '', sheet: blank(), open: every });
  const draft = $derived(people.drafts[key] ?? kept), change = (to: Draft) => { people.draft(key, to); wrong = ''; };
  let wrong = $state('');
  let looking = $state(false), open = $state(false), saving = $state(false), no = $state(''), found: { version: string; effects: Effect[] } = $state.raw({ version: '', effects: [] });

  const { account, serverId } = $derived(draft.sheet.defaults), jellyfin = $derived(account !== 'coast');
  const server = $derived(people.servers.find(({ id }) => id === (serverId ?? group?.serverId))), ready = $derived(people.servers.filter(({ authorityId }) => authorityId));
  /** The servers it reads the libraries of. Everyone goes over all of them. */
  const authorities = $derived(everyone ? ready.map(({ authorityId }) => authorityId!) : [draft.sheet.defaults.connectionId ?? server?.authorityId].filter((one) => !!one) as string[]);
  const libraries = $derived.by(() => { const known = authorities.map((one) => people.libraries(one)); return known.length && known.every((one) => one) ? (known.flat() as Library[]) : undefined; });
  $effect(() => untrack(() => void people.serve()));
  $effect(() => { const all = authorities; untrack(() => all.forEach((one) => void people.seek(one))); });

  /** What it comes to, with what it leaves open as Everyone says it. */
  const next = $derived(comesTo(draft, kept.sheet, people.base.sheet, libraries));
  const off = $derived(!people.may.change), inside = $derived(everyone ? people.everyone : group ? people.inside(group.id) : []);
  const changed = $derived(draft !== kept && (draft.name !== kept.name || differs(next, kept.sheet) || (jellyfin && [...draft.open].sort().join() !== [...kept.open].sort().join())));

  const reset = () => { people.draft(key); wrong = ''; };
  const set = (right: Right, value: RightValue) => change(saying(draft, next, right, value));
  const leave = (right: Right) => change(leaving(draft, right)), leaves = (right: Right) => draft.open.includes(right.id);
  const different = (right: Right) => leaves(right) !== kept.open.includes(right.id) || !sameValue(right.read(next), right.read(kept.sheet));
  const back = (right: Right) => (kept.open.includes(right.id) ? leave(right) : set(right, right.read(kept.sheet)));
  /** The way back of a line. Where As everyone is not one of its choices, that is what it leads to. */
  const undo = (right: Right) => {
    if (off) return undefined;
    const plain = right.setting && right.setting.kind !== 'switch' && right.setting.kind !== 'choice';
    if (!everyone && plain) return leaves(right) ? undefined : () => leave(right);
    return different(right) ? () => back(right) : undefined;
  };
  const kinds = $derived(accounts.map((one) => ({ ...one, disabled: one.value !== 'coast' && one.value !== account && !ready.length && !serverId })));
  /** With another kind of account, or on another server, what Jellyfin holds them to starts over, so all of it is Everyone's to say again. */
  const as = (to: InviteDefaults['account'], on: string | undefined) => { const sheet = withAccount(next, to, on); change({ ...draft, sheet, open: to !== 'coast' && (account === 'coast' || on !== serverId) ? every : draft.open }); };
  const look = async () => { found = everyone ? await people.weighAll(next) : await people.weigh(draft.name, next, group?.id, draft.open); };
  /** Says first who it changes. */
  const ask = async () => {
    if (looking || !draft.name.trim()) return;
    wrong = refuses(next) ?? '';
    if (wrong) return;
    looking = true;
    // Nobody is in a new one, so it changes nobody and there is nothing to say first.
    try { await look(); no = ''; if (group || everyone) open = true; else { await save(); wrong = no; } } catch (cause) { wrong = message(cause); } finally { looking = false; }
  };
  const save = async () => {
    if (saving) return;
    saving = true; no = '';
    try {
      const id = everyone ? void (await people.saveAll(next, found.version)) : await people.save(draft.name, next, found.version, group?.id, draft.open);
      open = false;
      reset();
      if (id && !group) onmade?.(id);
    } catch (cause) {
      no = message(cause);
      // Someone may have changed it meanwhile, so what is shown is looked at again.
      await look().catch(() => {});
    } finally { saving = false; }
  };
  const remove = (group: Group) => { asker.now = { title: `Delete ${group.name}?`, message: inside.length ? 'Whoever is in it keeps what they have, without a group.' : 'Nobody is in it, so nobody loses anything.', yes: 'Delete', danger: true, run: () => void people.drop(group.id, group.name).then((gone) => { if (gone) ongone?.(); }) }; };
  /** What a line says that only Everyone has to say. */
  const about = (right: Right) => (right.id !== 'sharing' ? undefined : everyone ? 'Only admins, others get it from their group' : undefined);
  const gets = (right: Right) => about(right) ?? (!everyone && right.kind === 'feature' && right.read(next) === null && right.id !== 'sharing' ? [right.read(people.base.sheet) ? 'On for everyone' : 'Off for everyone', right.needs?.replace(/^N/, 'n')].filter(Boolean).join(', ') : undefined);
</script>

<!-- Where the page ends, as with every form. -->
{#snippet end()}<Stack across="wrap"><Button icon="undo" label="Undo" disabled={!changed} onclick={reset} /><Button tinted icon="check" label="Save" disabled={!changed || !draft.name.trim()} busy={looking || (saving && !open)} opens={group || everyone ? 'dialog' : undefined} onclick={ask} /></Stack>{/snippet}
{#snippet line(right: Right, idle = false)}<RightLine {right} value={right.read(next)} server={!everyone} everyone={right.managed && !everyone ? { on: leaves(right), onleave: () => leave(right) } : undefined} {libraries} names={people.names} line={gets(right)} disabled={off || idle} onreset={undo(right)} onchange={(value) => set(right, value)} />{/snippet}

<Stack>
  {#if finer && jellyfin}<Finer value={(right) => right.read(next)} {line} {wrong} />
  {:else}
    {#if everyone}
      <Cells label="Everyone" state={wrong ? 'wrong' : undefined} message={wrong || (off ? 'You can look, but not change this.' : 'This counts for whoever has no group, and wherever a group or a person has nothing of their own.')}>
        <Cell icon="friends" label="In this group" value={many(inside.length)} opens onclick={() => onpath(['everyone'])} />
      </Cells>
    {:else}
      <Cells label={group?.name ?? 'New group'} state={wrong ? 'wrong' : undefined} message={wrong || (off ? 'You can look, but not change this.' : undefined)}>
        <Cell icon="uppercase" label="Name"><Field length={80} required readonly={off} placeholder="Friends" bind:value={() => draft.name, (name) => change({ ...draft, name })} /></Cell>
        <Picker icon="server" label="Jellyfin account" disabled={off} options={kinds} bind:value={() => account, (to) => as(to as InviteDefaults['account'], serverId ?? group?.serverId ?? ready[0]?.id)} />
        {#if jellyfin && (ready.length > 1 || server)}<Picker icon="server" label="Jellyfin server" disabled={off || ready.length < 2} options={(ready.length ? ready : people.servers).map(({ id, name }) => ({ value: id, label: name }))} bind:value={() => serverId ?? group?.serverId ?? undefined, (to) => as(account, to as string)} />{/if}
      </Cells>
    {/if}
    {#if group}
      <Cells title="In this group">
        {#if !inside.length}<Cell icon="friends" label="Nobody yet" />{/if}
        {#each inside as one (one.id)}<Cell icon="user" art={one.avatar ?? undefined} label={nameOf(one)} value={one.exceptions ? 'Something of their own' : undefined} opens onclick={() => onpath(['person', one.id])} />{/each}
      </Cells>
      {#if !off}<Cells label="The group itself"><Cell icon="trash" label="Delete group" danger onclick={() => remove(group)} /></Cells>{/if}
    {/if}
    {#each lines(jellyfin) as { name: section, rights }, i (section)}
      {#if section === 'Hours' && hours}{@const right = rightOf('hours')!}{@render hours(right.read(next) as Hours, off, (value) => set(right, value), everyone ? undefined : { on: leaves(right), onchange: (on) => (on ? leave(right) : set(right, right.read(next))) })}
      {:else}<Cells title={section} message={i === 0 ? (held(next) ? heldLine : newLine) : section === 'Libraries' ? 'Only for accounts Coast made in Jellyfin.' : undefined}>
          {#each rights as right (right.id)}{@render line(right)}{/each}
        </Cells>{/if}
    {/each}
    {#if jellyfin}<Cells label="Jellyfin"><Cell icon="server" label="More in Jellyfin" line="Downloads, Live TV, devices and the rest" long opens onclick={() => onpath(everyone ? ['server', 'jellyfin'] : ['group', key, 'jellyfin'])} /></Cells>{/if}
  {/if}
  {#if !off}{@render end()}{/if}
</Stack>

<Dialog bind:open busy={saving} title={found.effects.length ? `This changes ${found.effects.length} of ${inside.length} people` : 'This changes nobody now'} message={inside.length > found.effects.length && found.effects.length ? (everyone ? 'Where a group or a person has something of their own, they keep it.' : 'Whoever has something of their own keeps it.') : undefined}>
  {#if found.effects.length || no}<Cells material="fill" label="Who it changes" state={no ? 'wrong' : undefined} message={no || undefined}>
      {#each found.effects as { id, username, changes } (id)}{@const one = people.one(id)}<Cell icon="user" art={one?.avatar ?? undefined} label={one ? nameOf(one) : username} long line={changesLine(changes, people.names)} />
      {:else}<Cell icon="friends" label="Nobody" />{/each}
    </Cells>{/if}
  {#snippet actions()}<Button label="Cancel" disabled={saving} onclick={() => (open = false)} /><Button tinted label="Save" busy={saving} onclick={() => void save()} />{/snippet}
</Dialog>
