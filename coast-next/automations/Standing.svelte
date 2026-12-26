<!-- What waits because of an automation, and how everyone stands. Goes under the first lines of the tab. -->
<script lang="ts">
  import { Cell, Cells, Empty, Rows, Section, type NoteContent } from '../../coastal';
  import { people } from '../hub/people';
  import { habits, levels, type Automations } from './automations.svelte';
  import type { Queue } from './queue.svelte';
  let { automations, queue }: { automations: Automations; queue: Queue } = $props();
  const person = (id: string) => people.find((one) => one.id === id)!;
  const waiting = $derived<NoteContent[]>(queue.held.map((one) => ({ id: one.id, title: one.title.name, line: `${person(one.who).name}, ${one.why}`, art: one.title.wide, faces: [{ name: person(one.who).name, art: person(one.who).face }], actions: [
    { text: `Send ${one.title.name} now`, icon: 'check', tone: 'success', run: () => queue.drop(one.id) }, { text: `Decline ${one.title.name}`, icon: 'close', tone: 'danger', run: () => queue.drop(one.id) }] })));
</script>

{#snippet none()}<Empty sky="clear" title="Nothing waits yet" line="Held requests and how everyone stands show up here once Coast can run automations." />{/snippet}

<Section title="Requests and standing" list instead={automations.runs ? undefined : none}>
  <Rows label="Requests that wait" notes={waiting} />

  <Cells label="How everyone stands">
    {#each habits as one (one.id)}
      {#snippet menu()}{#each levels as level (level.value)}<Cell label={level.label} pressed={(automations.byHand[one.id] ?? one.level) === level.value} onclick={() => (automations.byHand[one.id] = level.value)} />{/each}{/snippet}
      <Cell art={person(one.id).face} label={person(one.id).name} line={`Watched ${one.watched} of the last ${one.of}`} value={levels.find(({ value }) => value === (automations.byHand[one.id] ?? one.level))!.label} onreset={automations.byHand[one.id] ? () => { delete automations.byHand[one.id]; } : undefined} {menu} />
    {/each}
  </Cells>
</Section>
