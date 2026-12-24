<!-- The first lines of the tab: what people ask for, and who runs the server. They go in a `Section` with a list. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Picker, Rows, Stack, type NoteContent } from '../../coastal';
  import { areas, mayChange, rightOf, says } from './access';
  import { lengths, type Asked, type People, type Someone } from './people.svelte';
  let { people, onopen }: { people: People; onopen: (id: string) => void } = $props();
  let ask = $state.raw<Asked>(), answering = $state(false), value = $state(''), until = $state('');

  const name = (id: string) => people.one(id)!.name;
  const says1 = ({ right, value }: Asked) => `${rightOf(right).label}: ${says(rightOf(right), value)}`;
  const look = (one: Asked) => { ask = one; value = one.value; until = ''; answering = true; };
  const settle = (yes: boolean) => { answering = false; if (ask) people.settle(ask, yes ? { value, until } : undefined); };
  const mine = (one: Asked) => mayChange(people.me, people.one(one.who)!);
  const asks = $derived<NoteContent[]>(people.asked.map((one) => ({ id: one.id, title: says1(one), line: `${name(one.who)}, ${one.why.replace(/^./, (first) => first.toLowerCase())}`, faces: [{ name: name(one.who), art: people.one(one.who)!.face! }],
    open: mine(one) ? () => look(one) : undefined, actions: mine(one) ? [{ text: `Yes, ${says1(one)}`, icon: 'check', main: true, run: () => people.settle(one, { value: one.value, until: '' }) }, { text: `No, ${says1(one)}`, icon: 'close', run: () => people.settle(one) }] : undefined })));

  const runs = $derived(people.all.filter(({ role }) => role !== 'member').sort((one) => (one.role === 'owner' ? -1 : 1)));
  const reach = (one: Someone) => { const open = areas.filter(({ id }) => one.areas[id] === 'change'); return open.length === areas.length ? 'Everything' : open.map(({ label }) => label).join(', ') || 'Only looks'; };
</script>

<Stack gap="nest">
  <Rows label="What people ask for" notes={asks} />
  {#if !asks.length}<Cells label="What people ask for"><Cell icon="check" label="Nobody asks for anything" /></Cells>{/if}
</Stack>
<Cells title="Runs the server">
  {#each runs as one (one.id)}<Cell art={one.face} label={one.name} line={one.role === 'owner' ? undefined : reach(one)} value={one.role === 'owner' ? 'Owner' : 'Admin'} opens onclick={() => onopen(one.id)} />{/each}
</Cells>

<Dialog bind:open={answering} title={ask ? `${rightOf(ask.right).label} for ${name(ask.who)}?` : ''} message={ask && `Now ${says(rightOf(ask.right), people.can(people.one(ask.who)!, ask.right).value)}. “${ask.why}”`} onsend={() => settle(true)} onclose={() => (ask = undefined)}>
  <Cells material="fill">
    {#if ask}<Picker icon={rightOf(ask.right).icon} label="Give" options={rightOf(ask.right).options} bind:value />{/if}
    <Picker icon="clock" label="For how long" options={lengths} empty="No end" bind:value={until} />
  </Cells>
  {#snippet actions()}<Button label="No" onclick={() => settle(false)} /><Button tinted submit label="Yes" />{/snippet}
</Dialog>
