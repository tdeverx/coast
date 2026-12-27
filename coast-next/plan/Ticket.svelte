<!-- Everything on one page. The ticket on top says what is picked so far, and what is under it changes that. -->
<script lang="ts">
  import { Section } from '../../coastal';
  import Paper from './Paper.svelte';
  import People from './People.svelte';
  import Some from './Some.svelte';
  import When from './When.svelte';
  import { here, liked, type From, type Plan } from './plan.svelte';
  let { plan, from }: { plan: Plan; from: From } = $props();
</script>

{#snippet what()}<Some title={from === 'movie' ? 'Or something else' : 'What'} all={plan.who.length ? liked(plan.who) : here.slice(0, 8)} {plan} />{/snippet}
{#snippet who()}<Section title="Who" list="whole"><People {plan} /></Section>{/snippet}
{#snippet when()}<Section title="When" list="whole"><When {plan} /></Section>{/snippet}

<!-- What it was started without comes first. -->
<Paper {plan} />
{#if from === 'movie' || from === 'set'}{@render who()}{@render when()}{@render what()}{:else if from === 'friend'}{@render what()}{@render when()}{@render who()}{:else}{@render who()}{@render what()}{@render when()}{/if}
