<!-- A time as large as a card, cut out of a scene, with whoever can come and when it is over under it. A concept. -->
<script lang="ts">
  import { Cutout, Heads, Stack, Text, type Face } from '../../coastal';
  let { time, art, faces, over, aside = false, onclick }: { time: string; art?: string; faces: Face[]; over: string; aside?: boolean; onclick: () => void } = $props();
</script>

<div class="when"><div class="time"><Cutout as="number" text={time} {art} {aside} {onclick} /></div><Stack across gap="nest"><Heads {faces} small /><Text quiet>{over}</Text></Stack></div>

<style>
  .when { display: grid; gap: var(--space-gap); justify-items: start; }
  .time { height: calc(var(--size-card) * 0.5); } /* by hand: two of them side by side on a phone, all of them on a desk */
  .time > :global(button) { height: 100%; }
</style>
