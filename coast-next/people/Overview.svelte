<!-- The tab: what people ask for, who runs the server, everyone by group, and what was changed. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Empty, Page, Picker, Rows, Section, Segmented, Stack, type NoteContent } from '../../coastal';
  import { areas, mayChange, rightOf, says } from './access';
  import { lengths, type Asked, type People, type Someone } from './people.svelte';
  let { people, onopen }: { people: People; onopen: (id: string) => void } = $props();
  const tabs = [{ value: 'overview', label: 'Overview' }, { value: 'people', label: 'People' }, { value: 'automations', label: 'Automations' }, { value: 'policies', label: 'Policies' }].map((tab) => ({ ...tab, disabled: tab.value !== 'people' }));
  let tab = $state('people'), choosing = $state(false), chosen = $state<string[]>([]);
  let ask = $state.raw<Asked>(), answering = $state(false), value = $state(''), until = $state('');

  const level = $derived(people.me.role === 'owner' ? 'change' : people.me.areas.people), may = $derived(level === 'change');
  const name = (id: string) => people.one(id)!.name;
  const says1 = ({ right, value }: Asked) => `${rightOf(right).label}: ${says(rightOf(right), value)}`;
  const look = (one: Asked) => { ask = one; value = one.value; until = ''; answering = true; };
  const settle = (yes: boolean) => { answering = false; if (ask) people.settle(ask, yes ? { value, until } : undefined); };
  const mine = (one: Asked) => mayChange(people.me, people.one(one.who)!);
  const asks = $derived<NoteContent[]>(people.asked.map((one) => ({ id: one.id, title: says1(one), line: `${name(one.who)}, ${one.why.replace(/^./, (first) => first.toLowerCase())}`, faces: [{ name: name(one.who), art: people.one(one.who)!.face! }],
    open: mine(one) ? () => look(one) : undefined, actions: mine(one) ? [{ text: `Yes, ${says1(one)}`, icon: 'check', main: true, run: () => people.settle(one, { value: one.value, until: '' }) }, { text: `No, ${says1(one)}`, icon: 'close', run: () => people.settle(one) }] : undefined })));

  const runs = $derived(people.all.filter(({ role }) => role !== 'member').sort((one) => (one.role === 'owner' ? -1 : 1)));
  const reach = (one: Someone) => { const open = areas.filter(({ id }) => one.areas[id] === 'change'); return open.length === areas.length ? 'Everything' : open.map(({ label }) => label).join(', ') || 'Only looks'; };
  const about = (one: Someone) => [one.suspended ? 'Suspended' : undefined, one.role === 'member' ? undefined : one.role === 'owner' ? 'Owner' : 'Admin', one.home && `${one.home.of}’s home`, one.until && `Until ${one.until}`].filter(Boolean).join(', ') || undefined;
  const pick = (id: string) => { chosen = chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id]; };
  const stop = () => { choosing = false; chosen = []; };
  const move = (to: string) => { for (const id of chosen) people.move(people.one(id)!, to); stop(); };
</script>

{#snippet end()}<Segmented label="Server settings" options={tabs} bind:value={tab} />{/snippet}
{#snippet hidden()}<Empty sky="fog" title="Not open to you" line="The owner decides which parts of the server an admin sees." />{/snippet}
{#snippet to()}{#each people.groups as group (group.id)}<Cell icon="friends" label={group.name} onclick={() => move(group.id)} />{/each}{/snippet}
{#snippet choose()}
  <Stack across="wrap">
    {#if choosing}<Button tinted icon="arrow" label={chosen.length ? `Move ${chosen.length} to` : 'Move to'} disabled={!chosen.length} menu={to} /><Button label="Done" onclick={stop} />
    {:else}<Button icon="checklist" label="Select" onclick={() => (choosing = true)} /><Button icon="plus" label="New group" onclick={() => onopen(people.make())} />{/if}
  </Stack>
{/snippet}

<Page>
  <Section title="Server" list {end} instead={level === 'hidden' ? hidden : undefined}>
    <Stack gap="nest">
      <Rows label="What people ask for" notes={asks} />
      {#if !asks.length}<Cells label="What people ask for"><Cell icon="check" label="Nobody asks for anything" /></Cells>{/if}
    </Stack>
    <Cells title="Runs the server">
      {#each runs as one (one.id)}<Cell art={one.face} label={one.name} line={one.role === 'owner' ? undefined : reach(one)} value={one.role === 'owner' ? 'Owner' : 'Admin'} opens onclick={() => onopen(one.id)} />{/each}
    </Cells>
  </Section>
  {#if level !== 'hidden'}
    <Section title="Everyone" list end={may ? choose : undefined}>
      {#each people.groups as group (group.id)}
        <Cells title={group.name}>
          <Cell icon="sliders" label="What they can do" opens disabled={choosing} onclick={() => onopen(group.id)} />
          {#each people.inside(group.id) as one (one.id)}
            <Cell art={one.face} label={one.name} line={about(one)} value={choosing ? undefined : one.seen} opens={!choosing} pressed={choosing ? chosen.includes(one.id) : undefined} disabled={choosing && !mayChange(people.me, one)} onclick={() => (choosing ? pick(one.id) : onopen(one.id))} />
          {/each}
        </Cells>
      {/each}
    </Section>
    <Section title="What changed" list>
      <Cells label="What changed">{#each people.did.slice(0, 8) as one (one.id)}<Cell icon="history" label={one.what} line={`${one.line}, by ${one.who}`} long value={one.when} />{/each}</Cells>
    </Section>
  {/if}
</Page>

<Dialog bind:open={answering} title={ask ? `${rightOf(ask.right).label} for ${name(ask.who)}?` : ''} message={ask && `Now ${says(rightOf(ask.right), people.can(people.one(ask.who)!, ask.right).value)}. “${ask.why}”`} onsend={() => settle(true)} onclose={() => (ask = undefined)}>
  <Cells material="fill">
    {#if ask}<Picker icon={rightOf(ask.right).icon} label="Give" options={rightOf(ask.right).options} bind:value />{/if}
    <Picker icon="clock" label="For how long" options={lengths} empty="No end" bind:value={until} />
  </Cells>
  {#snippet actions()}<Button label="No" onclick={() => settle(false)} /><Button tinted submit label="Yes" />{/snippet}
</Dialog>
