<!-- The automations someone has for themselves, and what they can start one with. Each opens as a page, since a canvas needs the room. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../../coastal';
  import { starters } from '../../automations/automations.svelte';
  import { touches } from '../../automations/steps';
  import type { Running } from '../running.svelte';
  let { me, running, along, onopen }: { me: string; running: Running; /** The one that is open on the page. */ along?: string; onopen?: (id: string) => void } = $props();
  const { automations } = $derived(running), own = $derived(automations.all.filter(({ by }) => by === me)), may = $derived(automations.may(me)), on = $derived(automations.may(me, 'on'));
  /** The ready ones that only touch what they may use. */
  const fit = $derived(starters.filter(({ steps }) => { const all = touches(steps()); return all.size && [...all].every((scope) => on.has(scope)); }));
</script>

<Stack>
  {#if own.length || !on.size}<Cells label="Your automations">
    {#each own as one (one.id)}<Cell icon={one.icon} label={one.name} value={automations.state(one)} opens open={one.id === along} onclick={() => onopen?.(one.id)} />{:else}<Cell icon="key" label="Not for your group" />{/each}
  </Cells>{/if}
  {#if fit.length || may.size}<Cells title="Add one">
    {#each fit as one (one.id)}<Cell icon={one.icon} label={one.name} onclick={() => onopen?.(automations.make(one, me))} />{/each}
    {#if may.size}<Cell icon="plus" label="Start from nothing" onclick={() => onopen?.(automations.make(undefined, me))} />{/if}
  </Cells>{/if}
</Stack>
