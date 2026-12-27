<!-- The form for an invite. It starts as the group has it, and what is changed here only counts for this one. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Empty, Field, Picker, Section, Stack, Swap, Waiting } from 'coastal';
  import { message } from '#lib/ui/client.js';
  import { told } from '../notes/told';
  import { blank, bodyOf, good, kinds, lastDay, limited, limits, mailed, memberFor, takes, usable, why, within, type Account, type Form, type Library } from './joining';
  import type { Joining } from './joined.svelte';
  import Links from './Links.svelte';
  let { joining, ondone }: { joining: Joining; /** It is made, and its links were seen. */ ondone: () => void } = $props();
  const { groups: read, servers: asked } = $derived(joining);
  const load = () => { void joining.came.load(); void joining.groups.load(); void joining.servers.load(); };
  $effect(() => untrack(load));
  const stage = $derived([read.stage, asked.stage].find((stage) => stage !== 'ready') ?? 'ready');
  const groups = $derived(read.data ?? []), servers = $derived(asked.data ?? []);

  let form: Form = $state(blank([])), busy = $state(false), wrong = $state(''), links: string[] = $state.raw([]);
  /** Starts once it is known which servers there are. */
  let began = false;
  $effect.pre(() => { if (stage === 'ready' && !began) { began = true; form = blank(servers); } });
  const group = $derived(groups.find(({ id }) => id === form.group)), choices = $derived(kinds(servers, group)), held = $derived(limited(group));
  const pick = (id: string) => {
    const group = groups.find((one) => one.id === id), next = { ...form, ...takes(group, servers) }, can = kinds(servers, group);
    // A group that asks for Jellyfin still works for a Coast account while Jellyfin is not there, unless it has limits.
    form = can.find(({ value }) => value === next.account)?.disabled ? { ...next, account: can.find(({ disabled }) => !disabled)?.value ?? next.account } : next;
  };

  /** What is on the server that was picked. */
  const server = $derived(form.account === 'coast' ? undefined : usable(servers).find(({ id }) => id === form.server));
  let libraries: Library[] = $state.raw([]), looking = $state(false), silent = $state('');
  $effect(() => {
    const one = server;
    libraries = []; silent = '';
    if (!one) return;
    let here = true;
    looking = true;
    joining.libraries(one).then((all) => { if (here) libraries = all; }, (cause) => { if (here) silent = message(cause); }).finally(() => { if (here) looking = false; });
    return () => { here = false; looking = false; };
  });
  const names = $derived(libraries.map(({ ItemId, Name }) => ({ value: ItemId, label: Name ?? ItemId })));

  const lasts = $derived([...new Set(['', '30', '90', '365', form.member])].map((value) => ({ value, label: memberFor(value ? Number(value) : null) })));
  const works = $derived([...new Set(['1', '7', '14', '30', form.days])].sort((a, b) => Number(a) - Number(b)).map((value) => ({ value, label: lastDay(Number(value)) })));
  const ready = $derived(good(form, servers, group));
  const send = async () => {
    if (!ready || busy) return;
    busy = true; wrong = '';
    try {
      const made = await joining.invite(bodyOf($state.snapshot(form), servers, group));
      // The letter has a link of its own, so there is none to hand over.
      if (mailed(form)) { told.say({ icon: 'mail', tone: 'success', title: 'Invite sent', line: form.email.trim() }); ondone(); } else links = made;
    } catch (cause) { wrong = message(cause); } finally { busy = false; }
  };
</script>

{#snippet waiting()}<Waiting as="tiles" />{/snippet}
{#snippet failed()}<Empty sky="fog" title="This can’t be reached" line="Coast did not answer. Try again in a moment."><Button material="clear" icon="refresh" label="Try again" onclick={load} /></Empty>{/snippet}
{#snippet stays()}<Cell icon="calendar" label="Another"><Field kind="number" min={1} max={limits.memberDays} note="days" ondone={(text) => { if (within(text, limits.memberDays)) form.member = String(Number(text)); }} /></Cell>{/snippet}
{#snippet ends()}<Cell icon="calendar" label="Another"><Field kind="number" min={1} max={limits.days} note="days" ondone={(text) => { if (within(text, limits.days)) form.days = String(Number(text)); }} /></Cell>{/snippet}
{#snippet all()}<Cell label="All, and new ones" keeps pressed={form.every} disabled={held} onclick={() => { form.every = !form.every; form.libraries = []; }} />{/snippet}

<Section title="Invite someone" list instead={stage === 'loading' ? waiting : stage === 'failed' ? failed : undefined}>
  <Stack onsend={send}>
    <Cells label="Invite someone" disabled={busy} message={wrong || undefined} state={wrong ? 'wrong' : undefined}>
      <Cell icon="uppercase" label="For"><Field required length={limits.label} autocomplete="off" bind:value={form.name} /></Cell>
      {#if joining.came.data?.letters}<Cell icon="mail" label="Email it to"><Field kind="email" note="Optional" length={254} autocomplete="off" bind:value={form.email} /></Cell>{/if}
      <Picker icon="friends" label="Group" options={[{ value: '', label: 'No group' }, ...groups.map(({ id, name }) => ({ value: id, label: name }))]} empty="No group" bind:value={() => form.group, (to) => pick(to as string)} />
      <Picker icon="server" label="Jellyfin account" line={why(servers, group)} options={choices} bind:value={() => form.account as string, (to) => { form.account = to as Account; }} />
      <Swap id={form.account === 'coast' || usable(servers).length < 2 ? undefined : 'server'} what={form.account === 'coast' || usable(servers).length < 2 ? undefined : usable(servers)}>{#snippet children(there)}
        <Picker icon="link" label="On" disabled={held} options={there.map(({ id, name }) => ({ value: id, label: name }))} bind:value={() => form.server, (to) => { form = { ...form, server: to as string, libraries: [], every: false }; }} />
      {/snippet}</Swap>
      <Swap id={server?.id} what={server}>{#snippet children()}
        <Picker icon="library" label="Libraries" line={silent || undefined} busy={looking} options={names} all={form.every ? 'All, and new ones' : 'All of them'} empty={form.every ? 'All, and new ones' : 'Choose'} more={all}
          bind:value={() => (form.every ? names.map(({ value }) => value) : form.libraries), (to) => { form.every = false; form.libraries = to as string[]; }} />
      {/snippet}</Swap>
      <Picker icon="userCheck" label="Member for" options={lasts} empty="No end" more={stays} bind:value={() => form.member, (to) => { form.member = to as string; }} />
      <Picker icon="calendar" label="Link works until" options={works} more={ends} bind:value={() => form.days, (to) => { form.days = to as string; }} />
      {#if !mailed(form)}<Cell icon="ticket" label="Good for"><Field kind="number" required min={1} max={limits.people} note={form.of === '1' ? 'person' : 'people'} bind:value={form.of} /></Cell>
      <Cell icon="copy" label="Make"><Field kind="number" required min={1} max={limits.links} note={form.links === '1' ? 'link' : 'links'} bind:value={form.links} /></Cell>{/if}
    </Cells>
    <Button tinted submit wide label={mailed(form) ? 'Send it' : form.links === '1' || !within(form.links, limits.links) ? 'Invite' : `Make ${form.links} links`} {busy} disabled={!ready} />
  </Stack>
</Section>

<Links {links} onclose={() => { links = []; ondone(); }} />
