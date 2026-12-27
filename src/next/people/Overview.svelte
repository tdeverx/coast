<!-- The first page: what people ask for, who runs the server, the groups, and what changed. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Picker, Rows, Section, Stack, type NoteContent } from 'coastal';
  import type { Snippet } from 'svelte';
  import { rightOf, says, type RightValue } from '#lib/auth/rights.js';
  import { didWords, endOf, labelOf, lengths, nameOf, people as many, reachCount, roleOf, runners, seen, told, type Ask, type Wish } from './access';
  import type { People } from './roster.svelte';
  import RightLine from './RightLine.svelte';
  let { people, end, children, onpath }: { people: People; end?: Snippet; children?: Snippet; onpath: (path: string[]) => void } = $props();
  let ask = $state.raw<Ask>(), answering = $state(false), value = $state.raw<RightValue>(null), until = $state('');

  const right = $derived(ask && rightOf(ask.right)), has = $derived(ask && people.has(ask.userId));
  const look = (one: Ask) => { ask = one; value = one.value; until = ''; answering = true; void people.read(one.userId); };
  const settle = (yes: boolean) => { answering = false; if (ask) void people.settle(ask, yes ? { value, until: endOf(until) } : undefined); };
  const wish = ({ right: id, value }: Ask) => { const right = rightOf(id); return right ? `${right.label}: ${says(right, value, people.names)}` : labelOf(id); };
  const asks = $derived(people.asks.flatMap((one): NoteContent[] => {
    const who = people.one(one.userId);
    if (!who) return [];
    const what = wish(one), may = who.mayChange;
    return [{ id: one.id, title: what, line: [nameOf(who), one.why].filter(Boolean).join(', '), faces: [{ name: nameOf(who), art: who.avatar ?? undefined }], open: may ? () => look(one) : undefined,
      actions: may ? [{ text: `Yes, ${what}`, icon: 'check', tone: 'success', run: () => void people.settle(one, { value: one.value, until: null }) }, { text: `No, ${what}`, icon: 'close', tone: 'danger', run: () => void people.settle(one) }] : undefined }];
  }));
  // An invite to give away. Whoever comes with it needs a group to come into.
  let wanted = $state.raw<Wish>(), inviting = $state(false), group = $state('');
  const consider = (one: Wish) => { wanted = one; group = people.group(people.one(one.userId)?.groupId)?.id ?? people.groups[0]?.id ?? ''; inviting = true; };
  const answer = (yes: boolean) => { if (yes && !group) return; inviting = false; if (wanted) void people.grant(wanted, yes ? group : undefined); };
  const wisher = $derived(wanted && people.one(wanted.userId));
  const wishes = $derived(people.wishes.flatMap((one): NoteContent[] => {
    const who = people.one(one.userId);
    if (!who) return [];
    const may = who.mayChange;
    return [{ id: one.id, title: 'An invite to give away', line: [nameOf(who), one.note].filter(Boolean).join(', '), faces: [{ name: nameOf(who), art: who.avatar ?? undefined }], open: may ? () => consider(one) : undefined,
      actions: may ? [{ text: 'Yes, and for which group', icon: 'check', tone: 'success', run: () => consider(one) }, { text: 'No invite', icon: 'close', tone: 'danger', run: () => void people.grant(one) }] : undefined }];
  }));
  const all = $derived([...asks, ...wishes]);
  const asker = $derived(ask && people.one(ask.userId));
  const changed = $derived(told(people.did).slice(0, 8));
</script>

<Section title="People" list {end} alone={!!end}>
  <Stack gap="nest">
    <Rows label="What people ask for" notes={all} />
    {#if !all.length}<Cells label="What people ask for"><Cell icon="check" label="Nobody asks for anything" /></Cells>{/if}
  </Stack>
  <Cells title="Runs the server">
    {#each runners(people.everyone) as one (one.id)}<Cell icon="user" art={one.avatar ?? undefined} label={nameOf(one)} value={roleOf(one)} opens onclick={() => onpath(['person', one.id])} />{/each}
    <Cell icon="shield" label="What admins get to" value={people.areas && reachCount(people.areas)} opens onclick={() => onpath(['admins'])} />
  </Cells>
  <Cells title="Members">
    <Cell icon="friends" label="Everyone" value={many(people.everyone.length)} opens onclick={() => onpath(['everyone'])} />
    {#each people.groups as group (group.id)}<Cell icon="sliders" label={group.name} value={many(people.inside(group.id).length)} opens onclick={() => onpath(['group', group.id])} />{/each}
    {#if people.may.change}<Cell icon="plus" label="New group" opens onclick={() => onpath(['group', 'new'])} />{/if}
  </Cells>
  {@render children?.()}
</Section>
{#if changed.length}<Section title="What changed" list>
  <Cells label="What changed">
    {#each changed as one (one.id)}{@const words = didWords(one, people.names)!}<Cell icon="history" label={[words.label, one.subjectName].filter(Boolean).join(', ')} line={[words.line, one.actor && `by ${one.actor}`].filter(Boolean).join(', ') || undefined} long value={seen(one.createdAt)} />{/each}
  </Cells>
</Section>{/if}

<Dialog bind:open={answering} title={ask && asker ? `${labelOf(ask.right)} for ${nameOf(asker)}?` : ''} message={[right && has && `Now: ${says(right, right.read(has.now), people.names)}.`, ask?.why && `“${ask.why}”`].filter(Boolean).join(' ') || undefined} onsend={() => settle(true)} onclose={() => (ask = undefined)}>
  <Cells material="fill">
    {#if right && ask}<RightLine {right} {value} libraries={people.libraries(people.details(ask.userId)?.authority)} names={people.names} onchange={(to) => { value = to; }} />{/if}
    <Picker icon="clock" label="For how long" options={lengths} empty="No end" bind:value={() => until, (to) => { until = to as string; }} />
  </Cells>
  {#snippet actions()}<Button label="No" onclick={() => settle(false)} /><Button tinted submit label="Yes" />{/snippet}
</Dialog>

<Dialog bind:open={inviting} title={wisher ? `An invite for ${nameOf(wisher)}?` : ''} message={[wanted?.note && `“${wanted.note}”`, people.groups.length ? 'They can invite one person.' : 'Make a group first, for whoever they invite.'].filter(Boolean).join(' ')} onsend={() => answer(true)} onclose={() => (wanted = undefined)}>
  <Cells material="fill"><Picker icon="friends" label="Comes into" disabled={!people.groups.length} options={people.groups.map(({ id, name }) => ({ value: id, label: name }))} empty="No group yet" bind:value={() => group, (to) => { group = to as string; }} /></Cells>
  {#snippet actions()}<Button label="No" onclick={() => answer(false)} /><Button tinted submit label="Yes" disabled={!group} />{/snippet}
</Dialog>
