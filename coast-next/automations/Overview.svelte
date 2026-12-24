<!-- The tab: every automation, the requests that wait, and how everyone stands. -->
<script lang="ts">
  import { Cell, Cells, Empty, Page, Picker, Rows, Section, Segmented, Stack, Switch, type NoteContent } from '../../coastal';
  import { people } from '../hub/people';
  import { always, habits, levels, starters, type Automation, type Automations } from './automations.svelte';
  import { scopes } from './blocks';
  import type { Queue } from './queue.svelte';
  let { automations, queue, onopen }: { automations: Automations; queue: Queue; onopen: (id: string) => void } = $props();
  const tabs = [{ value: 'overview', label: 'Overview' }, { value: 'members', label: 'Members' }, { value: 'automations', label: 'Automations' }, { value: 'policies', label: 'Policies' }].map((tab) => ({ ...tab, disabled: tab.value !== 'automations' }));
  let tab = $state('automations');
  const own = $derived(automations.all.filter(({ about, by }) => !about && !by)), members = $derived(automations.all.filter(({ by }) => by)), of = (about: string) => automations.all.filter((one) => one.about === about);
  // An admin cannot undo what the owner paused.
  const theirs = $derived(automations.paused === 'owner' && automations.as === 'admin');
  const person = (id: string) => people.find((one) => one.id === id)!;
  const waiting = $derived<NoteContent[]>(queue.held.map((one) => ({ id: one.id, title: one.title.name, line: `${person(one.who).name}, ${one.why}`, art: one.title.wide, faces: [{ name: person(one.who).name, art: person(one.who).face }], actions: [
    { text: `Send ${one.title.name} now`, icon: 'check', main: true, run: () => queue.drop(one.id) }, { text: `Decline ${one.title.name}`, icon: 'close', run: () => queue.drop(one.id) }] })));
</script>

{#snippet row(one: Automation)}<Cell icon={one.icon} label={one.name} line={automations.mine(one) ? automations.next(one) : 'Locked'} value={automations.state(one)} opens onclick={() => onopen(one.id)} />{/snippet}
{#snippet end()}<Segmented label="Server settings" options={tabs} bind:value={tab} />{/snippet}
{#snippet news()}
  <Cell icon="plus" label="Start from nothing" onclick={() => onopen(automations.make())} />
  {#each starters as one (one.id)}<Cell icon={one.icon} label={one.name} onclick={() => onopen(automations.make(one))} />{/each}
{/snippet}

{#snippet none()}<Empty sky="clear" title="Nothing waits yet" line="Held requests and how everyone stands show up here once Coast can run automations." />{/snippet}

<Page>
  <Section title="Server" list {end}>
    <Stack>
      <Cells title="Requests" message={automations.runs ? undefined : 'Coast can’t run these yet. What you set is kept.'}>{#each of('requests') as one (one.id)}{@render row(one)}{/each}</Cells>
      <Cells title="Playback">{#each of('playback') as one (one.id)}{@render row(one)}{/each}</Cells>
      <Cells title="Your own">
        {#each own as one (one.id)}{@render row(one)}{/each}
        <Cell icon="plus" label="Make one" menu={news} />
      </Cells>
      <Cells title="All of them">
        <Cell icon="pause" label={automations.as === 'owner' ? 'Pause everything' : 'Pause all but the locked'} disabled={theirs}><Switch bind:on={() => !!automations.paused, (on) => { automations.paused = on ? automations.as : ''; }} /></Cell>
      </Cells>
    </Stack>
    <Cells title="Tasks">{#each of('tasks') as one (one.id)}{@render row(one)}{/each}</Cells>
    <Stack>
      <Cells title="Always running" message="Never waits and can’t be turned off.">{#each always as one (one.label)}<Cell icon={one.icon} label={one.label} />{/each}</Cells>
      <Cells title="What members may use" message="Only ever for themselves.">
        {#each scopes as { value, label, icon } (value)}
          {#if value === 'people' || value === 'server'}<Cell {icon} {label} value="Admins" />
          {:else}<Picker {icon} {label} disabled={automations.as === 'admin'} options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'Turn on', line: 'What comes ready' }, { value: 'make', label: 'Make their own' }]} bind:value={automations.members[value]} />{/if}
        {/each}
      </Cells>
      {#if members.length}<Cells title="From members">{#each members as one (one.id)}{@const by = person(one.by!)}<Cell art={by.face} label={one.name} line={by.name} value={automations.state(one)} opens onclick={() => onopen(one.id)} />{/each}</Cells>{/if}
    </Stack>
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
