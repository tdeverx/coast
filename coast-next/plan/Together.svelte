<!-- Starts with who. What they would all like comes out of that, and then when. -->
<script lang="ts">
  import { Section } from '../../coastal';
  import Everyone from './Everyone.svelte';
  import Some from './Some.svelte';
  import When from './When.svelte';
  import { here, liked, type Plan } from './plan.svelte';
  let { plan }: { plan: Plan } = $props();
</script>

<Everyone {plan} />
<Some title={plan.who.length ? `On your list and ${plan.who.length === 1 ? `${plan.who[0]}’s` : 'theirs'}` : 'On your list'} all={plan.who.length ? liked(plan.who) : here.slice(0, 8)} {plan} />
<Section title="When" list="whole"><When {plan} /></Section>
