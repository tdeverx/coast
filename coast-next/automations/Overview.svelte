<!-- The tab: every automation, the requests that wait, and how everyone stands. -->
<script lang="ts">
  import { Cell, Cells, Empty, Page, Picker, Rows, Section, Segmented, Switch, type NoteContent } from '../../coastal';
  import { people } from '../hub/people';
  import { habits, levels, starters, type Automations } from './automations.svelte';
  import type { Queue } from './queue.svelte';
  let { automations, queue, onopen }: { automations: Automations; queue: Queue; onopen: (id: string) => void } = $props();
  const tabs = [{ value: 'overview', label: 'Overview' }, { value: 'members', label: 'Members' }, { value: 'automations', label: 'Automations' }, { value: 'policies', label: 'Policies' }].map((tab) => ({ ...tab, disabled: tab.value !== 'automations' }));
  let tab = $state('automations');
  const ours = $derived(automations.all.filter(({ ready }) => ready)), own = $derived(automations.all.filter(({ ready }) => !ready));
  const person = (id: string) => people.find((one) => one.id === id)!;
  const waiting = $derived<NoteContent[]>(queue.held.map((one) => ({ id: one.id, title: one.title.name, line: `${person(one.who).name}, ${one.why}`, art: one.title.wide, faces: [{ name: person(one.who).name, art: person(one.who).face }], actions: [
    { text: `Send ${one.title.name} now`, icon: 'check', main: true, run: () => queue.drop(one.id) }, { text: `Decline ${one.title.name}`, icon: 'close', run: () => queue.drop(one.id) }] })));
</script>

{#snippet end()}<Segmented label="Server settings" options={tabs} bind:value={tab} />{/snippet}
{#snippet news()}
  <Cell icon="plus" label="Start from nothing" onclick={() => onopen(automations.make())} />
  {#each starters as one (one.id)}<Cell icon={one.icon} label={one.name} onclick={() => onopen(automations.make(one))} />{/each}
{/snippet}

{#snippet none()}<Empty sky="clear" title="Nothing waits yet" line="Held requests and how everyone stands show up here once Coast can run automations." />{/snippet}

<Page>
  <Section title="Server" list {end}>
    <Cells title="From Coast" message={automations.runs ? undefined : 'Coast can’t run these yet. What you set is kept.'}>
      {#each ours as one (one.id)}<Cell icon={one.icon} label={one.name} value={automations.state(one)} opens onclick={() => onopen(one.id)} />{/each}
    </Cells>
    <Cells title="Your own">
      {#each own as one (one.id)}<Cell icon={one.icon} label={one.name} value={automations.state(one)} opens onclick={() => onopen(one.id)} />{/each}
      <Cell icon="plus" label="Make one" menu={news} />
    </Cells>
    <Cells title="All of them">
      <Cell icon="pause" label="Pause everything"><Switch bind:on={automations.paused} /></Cell>
      <Picker icon="key" label="Who can make them" bind:value={automations.makers} options={[{ value: 'admins', label: 'Admins' }, { value: 'some', label: 'Members you allow', line: 'Only about themselves' }]} />
    </Cells>
  </Section>
  <Section title="Requests and standing" list instead={automations.runs ? undefined : none}>
    <Rows label="Requests that wait" notes={waiting} />

    <Cells label="How everyone stands">
      {#each habits as one (one.id)}
        {#snippet menu()}{#each levels as level (level.value)}<Cell label={level.label} pressed={(automations.byHand[one.id] ?? one.level) === level.value} onclick={() => (automations.byHand[one.id] = level.value)} />{/each}{/snippet}
        <Cell art={person(one.id).face} label={person(one.id).name} line={`Watched ${one.watched} of the last ${one.of}`} value={levels.find(({ value }) => value === (automations.byHand[one.id] ?? one.level))!.label} onreset={automations.byHand[one.id] ? () => { delete automations.byHand[one.id]; } : undefined} {menu} />
      {/each}
    </Cells>
  </Section>
</Page>
