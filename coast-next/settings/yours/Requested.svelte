<!-- What you asked for: what Coast wants to know, what waits and why, and how you stand. Only ever your own. -->
<script lang="ts">
  import { Cell, Cells, Rows, Stack } from '../../../coastal';
  import { habits, levels } from '../../automations/automations.svelte';
  import type { Running } from '../running.svelte';
  import { unwatched } from '../server/waits';
  let { me, running }: { me: string; running: Running } = $props();
  const { queue, automations } = $derived(running), asks = $derived(unwatched(running)), you = $derived(habits.find(({ id }) => id === me)), level = $derived(automations.byHand[me] ?? you?.level);
</script>

<Stack>
  {#if asks.length}<Rows label="Not watched yet" notes={asks} />{/if}
  <Cells title="Waiting">
    {#each running.held as one (one.id)}
      {#snippet menu()}
        {#if !queue.first(one.id)}<Cell icon="skipBack" label="Ask for this one first" onclick={() => queue.sooner(one.id)} />{/if}
        <Cell icon="trash" label="Cancel it" danger onclick={() => queue.drop(one.id)} />
      {/snippet}
      <Cell art={one.title.tall} label={one.title.name} line={one.why.replace(/^./, (first) => first.toUpperCase())} {menu} />
    {:else}<Cell icon="check" label="Nothing waits" />{/each}
  </Cells>
  {#if you}<Cells title="Your standing" message="Watch what you ask for, and you can ask for more.">
    {#if automations.runs}<Cell icon="userCheck" label={levels.find(({ value }) => value === level)!.label} value={`${you.watched} of ${you.of} watched`} />{/if}
    <Cell icon="ticket" label="Films this week" value="2 of 2 used" />
    <Cell icon="ticket" label="Series this month" value="1 of 3 used" />
  </Cells>{/if}
</Stack>
