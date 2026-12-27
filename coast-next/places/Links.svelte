<!--
  The last weeks as one line of days. Days in a row are one pill of what was watched, and where one was missed the pill splits. Nothing is counted down or lost. Today has a place that is still open.
-->
<script lang="ts">
  import Day from './Day.svelte';
  type One = { id: string; day: string; short: string; name: string; art?: string };
  let { days, onopen }: { days: One[]; onopen: (id: string) => void } = $props();
  let on = $state<number>(), watched = $state(false);
  const last = $derived(days.length - 1), artOf = (i: number) => (i === last && !watched ? undefined : days[i]?.art);
  const runs = $derived(days.reduce<number[][]>((all, _, i) => { if (i && artOf(i) && artOf(i - 1)) all.at(-1)!.push(i); else all.push([i]); return all; }, []));
</script>
{#each runs as run (run[0])}<div class="run" class:joined={artOf(run[0]!)}>{#each run as i (i)}{@const one = days[i]!}<Day {...one} art={artOf(i)} today={i === last} open={on === i} onpoint={(is) => { if (is) on = i; else if (on === i) on = undefined; }} onclick={() => { if (i === last && !watched) watched = true; else onopen(one.id); }} />{/each}</div>{/each}
<style>
  .run { flex: none; align-self: start; display: flex; align-items: start; gap: var(--space-tight); }
  /* The run is the pill, so only its two ends are round. */
  .joined > :global(:first-child > button) { border-start-start-radius: var(--radius-round); border-end-start-radius: var(--radius-round); }
  .joined > :global(:last-child > button) { border-start-end-radius: var(--radius-round); border-end-end-radius: var(--radius-round); }
</style>
