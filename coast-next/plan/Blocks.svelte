<!-- What is on, one after another, with the break between: the kit's `Lineup`. A concept. -->
<script lang="ts">
  import { Cell, Lineup } from '../../coastal';

  import { clock, spoken, wide } from '../spruce/data';
  import { long, type Plan } from './plan.svelte';
  let { plan, still = false }: { plan: Plan; /** Only shows it, nothing can be taken out or moved. */ still?: boolean } = $props();
  const all = $derived(plan.titles.map((one, i, list) => ({ id: one.id, name: one.name, art: wide(one), minutes: long(one), head: plan.at === undefined ? spoken(long(one)) : clock(plan.at + list.slice(0, i).reduce((sum, one) => sum + long(one) + plan.pause, 0)) })));
  const says = (minutes: number) => (minutes ? `${minutes} min break` : 'No break');
</script>

{#snippet breaks()}{#each [0, 5, 10, 15, 20, 30, 45, 60] as minutes (minutes)}<Cell label={says(minutes)} pressed={plan.pause === minutes} onclick={() => (plan.pause = minutes)} />{/each}{/snippet}
<Lineup {all} between={{ label: says(plan.pause), menu: still ? undefined : breaks }} onmove={still ? undefined : plan.shifts} onout={still ? undefined : (id) => plan.shows(plan.titles.find((one) => one.id === id)!, true)} />
