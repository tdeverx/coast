<!-- The picture is all there is, and one line of glass at its foot. It asks one thing at a time and takes the shape of what it asks. -->
<script lang="ts">
  import { Dock, Edge, Faces, Plane, Stack, Swap } from '../../../coastal';
  import Answer from '../../switching/Answer.svelte';
  import type { Arrival } from '../arrival.svelte';
  import Asks from '../Asks.svelte';
  import Bar from '../Bar.svelte';
  import Said from '../Said.svelte';
  let { arrival, high }: { arrival: Arrival; high: number } = $props();
  const { picking } = $derived(arrival), who = $derived(arrival.step === 'who'), picks = $derived(arrival.step === 'picture' || (arrival.way === 'known' && arrival.step === 'how'));
</script>

<Edge at="bottom" shade stands={high * (who ? 0.5 : 0.3)} />
<Plane><Dock at="bottom"><Stack gap="gap">
  {#if who}<Faces whole open people={picking.all} value={picking.hub.me} label="Profiles" bind:front={() => picking.front, picking.look} onopen={() => {}} onpick={picking.pick} />{/if}
  <Said {arrival} center />
  <Swap fit="high" id={`${arrival.stranger ? 'door' : arrival.step} ${arrival.ask}`} what={arrival.step}>{#snippet children(step)}{#if step === 'who'}<Stack center><Answer {picking} /></Stack>{:else}<Asks {arrival} {step} />{/if}{/snippet}</Swap>
  {#if picks}<Bar {arrival} />{/if}
</Stack></Dock></Plane>
