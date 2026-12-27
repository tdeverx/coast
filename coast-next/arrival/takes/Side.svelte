<!-- You come in through the sidebar, where everything about you is later too. The picture stays clear beside it, and once you are in it folds away into the pill. -->
<script lang="ts">
  import { Avatar, Faces, Heads, Pin, Side, Stack, Swap } from '../../../coastal';
  import type { Arrival } from '../arrival.svelte';
  import Asks from '../Asks.svelte';
  import Bar from '../Bar.svelte';
  import Said from '../Said.svelte';
  let { arrival }: { arrival: Arrival } = $props();
  const { picking } = $derived(arrival);
  const known = $derived(arrival.way === 'known' && arrival.step === 'how');
  let fan = $state<Faces>();
  // Whoever just typed a code can go on with the keyboard, from their own face.
  $effect(() => { if (arrival.step === 'who') fan?.focus(); });
</script>

<Side label="Sign in" open={picking.open}>
  <Swap fit="high" id={arrival.stranger ? 'door' : arrival.step} what={arrival.step}>{#snippet children(step)}<Stack>
    {#if step === 'who'}<Faces as="fan" whole open people={picking.all} value={picking.hub.me} asks={picking.asks} label="Profiles" bind:front={() => picking.front, picking.look} onopen={() => {}} onpick={picking.pick} bind:this={fan} />
    {:else if known}<Faces as="fan" whole open people={arrival.faces} value={arrival.person.id} label="Who" bind:front={() => arrival.person.id, arrival.look} onopen={() => {}} onpick={arrival.look} />
    {:else if step === 'picture'}<Bar {arrival} />
    {:else if step === 'invite'}<Heads faces={arrival.faces.toReversed().map(({ name, face }) => ({ name, art: face }))} />
    {:else if arrival.person.face}<Avatar name={arrival.person.name} art={arrival.person.face} />{/if}
    <Said {arrival} />
    {#if step !== 'who'}<Asks {arrival} {step} />{:else if picking.asking}<Pin label={`PIN for ${picking.person.name}`} onfull={picking.check} />{/if}
  </Stack>{/snippet}</Swap>
</Side>
