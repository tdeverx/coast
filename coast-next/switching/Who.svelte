<!-- The whole screen, in the idea that is being looked at. Goes in the stage layer, while `picking.there`. -->
<script lang="ts">
  import { innerHeight } from 'svelte/reactivity/window';
  import { Stage } from '../../coastal';
  import type { Picking, Take } from './picking.svelte';
  import Back from './takes/Back.svelte';
  import Beside from './takes/Beside.svelte';
  import Face from './takes/Face.svelte';
  import Focus from './takes/Focus.svelte';
  import Lens from './takes/Lens.svelte';
  import Drift from './takes/Drift.svelte';
  import Swipe from './takes/Swipe.svelte';
  import Wallet from './takes/Wallet.svelte';
  import Wheel from './takes/Wheel.svelte';
  import Slices from './takes/Slices.svelte';
  let { picking }: { picking: Picking } = $props();
  const all: Record<Take, typeof Focus> = { focus: Focus, hub: Beside as typeof Focus, face: Face, panes: Slices as typeof Focus, lens: Lens, back: Back, drift: Drift, swipe: Swipe as typeof Focus, wallet: Wallet, wheel: Wheel };
  const One = $derived(all[picking.take]), high = $derived(innerHeight.current ?? 0);
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && picking.open) { event.preventDefault(); picking.back(); } }} />
<Stage art={picking.person.art} open={picking.open} ongone={picking.gone} who={picking.open && !picking.inside ? undefined : picking.person.name}>{#key picking.take}<One {picking} {high} />{/key}</Stage>
