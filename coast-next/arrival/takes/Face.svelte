<!-- Your face in the middle from the first moment. Whoever invited you stands beside it, your picture is picked by turning it, and once you are in the others of your home come out from behind it: that is the dial for who is watching. -->
<script lang="ts">
  import { Dock, Edge, Faces, Plane, Stack, Swap } from '../../../coastal';
  import Answer from '../../switching/Answer.svelte';
  import type { Arrival } from '../arrival.svelte';
  import Asks from '../Asks.svelte';
  import Said from '../Said.svelte';
  let { arrival, high }: { arrival: Arrival; high: number } = $props();
  const { picking } = $derived(arrival), who = $derived(arrival.step === 'who');
</script>

<Edge at="bottom" shade stands={high * 0.65} />
<Plane><Dock at="center"><Stack gap="gap">
  <Faces whole open alone={arrival.alone} people={arrival.faces} value={arrival.person.id} label="Profiles" bind:front={() => arrival.person.id, arrival.look} onopen={() => {}} onpick={(id) => { if (who) picking.pick(id); }} />
  <Said {arrival} center />
  <Swap fit="high" id={arrival.stranger ? 'door' : arrival.step} what={arrival.step}>{#snippet children(step)}{#if step === 'who'}<Stack center><Answer {picking} /></Stack>{:else}<Asks {arrival} {step} />{/if}{/snippet}</Swap>
</Stack></Dock></Plane>
