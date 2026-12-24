<!-- What someone sees of it: what waits and why, what they have not watched yet, and how they stand. Only ever their own. -->
<script lang="ts">
  import { Cell, Cells, Empty, Page, Rows, Section, type NoteContent } from '../../coastal';
  import { habits, levels, starters, type Automations } from './automations.svelte';
  import { touches } from './steps';
  import type { Queue } from './queue.svelte';
  let { who, queue, automations, onopen }: { who: string; queue: Queue; automations: Automations; onopen: (id: string) => void } = $props();
  const you = $derived(habits.find(({ id }) => id === who)!), level = $derived(automations.byHand[who] ?? you.level);
  const alerts = $derived<NoteContent[]>(queue.quiet.map(({ id, title, days }) => ({ id, title: 'Still want to watch it?', line: `${title.name} goes in ${days} days`, art: title.wide, actions: [
    { text: 'Keep it', main: true, run: () => queue.settle(id) }, { text: `Let ${title.name} go`, icon: 'close', run: () => queue.settle(id) }] })));
  const own = $derived(automations.all.filter(({ by }) => by === who)), may = $derived(automations.may(who)), on = $derived(automations.may(who, 'on'));
  /** The ready ones that only touch what they may use. */
  const fit = $derived(starters.filter(({ steps }) => { const all = touches(steps()); return all.size && [...all].every((scope) => on.has(scope)); }));
  const held = $derived(queue.held.filter((one) => one.who === who));
</script>

{#snippet news()}
  {#if may.size}<Cell icon="plus" label="Start from nothing" onclick={() => onopen(automations.make(undefined, who))} />{/if}
  {#each fit as one (one.id)}<Cell icon={one.icon} label={one.name} onclick={() => onopen(automations.make(one, who))} />{/each}
{/snippet}
{#snippet none()}<Empty sky="clear" title="Nothing to answer" />{/snippet}

<Page>
  <Section title="Not watched yet" list instead={automations.runs && alerts.length ? undefined : none}><Rows label="Not watched yet" notes={alerts} /></Section>
  <Section title="Your requests" list>
    <Cells title="Waiting" message={automations.runs && held.length ? undefined : 'Nothing waits.'}>
      {#each automations.runs ? held : [] as one (one.id)}
        {#snippet menu()}
          {#if !queue.first(one.id)}<Cell icon="skipBack" label="Ask for this one first" onclick={() => queue.sooner(one.id)} />{/if}
          <Cell icon="trash" label="Cancel it" danger onclick={() => queue.drop(one.id)} />
        {/snippet}
        <Cell art={one.title.tall} label={one.title.name} line={one.why.replace(/^./, (first) => first.toUpperCase())} {menu} />
      {/each}
    </Cells>
    {#if on.size || own.length}<Cells title="Your automations">
      {#each own as one (one.id)}<Cell icon={one.icon} label={one.name} value={automations.state(one)} opens onclick={() => onopen(one.id)} />{/each}
      {#if fit.length || may.size}<Cell icon="plus" label="Add one" menu={news} />{/if}
    </Cells>{/if}
    <Cells title="Your standing" message="Watch what you ask for, and you can ask for more.">
      {#if automations.runs}<Cell icon="userCheck" label={levels.find(({ value }) => value === level)!.label} value={`${you.watched} of ${you.of} watched`} />{/if}
      <Cell icon="ticket" label="Films this week" value="2 of 2 used" />
      <Cell icon="ticket" label="Series this month" value="1 of 3 used" />
    </Cells>
  </Section>
</Page>
