<!-- What is on, one after another: each movie as high as it is long, with the break between. A concept. -->
<script lang="ts">
  import { Button, Text } from '../../coastal';
  import Block from './Block.svelte';
  import { long, type Plan } from './plan.svelte';
  let { plan, still = false }: { plan: Plan; /** Only shows it, nothing can be taken out. */ still?: boolean } = $props();
  const all = $derived(plan.titles.map((title, i, list) => ({ title, at: plan.at === undefined ? undefined : plan.at + list.slice(0, i).reduce((sum, one) => sum + long(one) + plan.pause, 0) })));
</script>

<div class="night">{#each all as { title, at }, i (title.id)}
  {#if i}<span class="break"><Text role="small" quiet counts>{plan.pause ? `${plan.pause} min break` : ''}</Text></span>{/if}
  <Block {title} {at}>{#if !still}<Button bare size="small" material="clear" icon="close" label={`Take out ${title.name}`} onclick={() => plan.shows(title, true)} />{/if}</Block>
{/each}</div>

<style>
  .night { --minute: calc((var(--size-control) + var(--space-nest)) / 60); display: grid; }
  .break { display: grid; place-items: center; min-height: var(--space-gap); padding-block: var(--space-tight); }
</style>
