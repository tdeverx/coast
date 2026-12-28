<!-- Backstage between the top and the foot: the part, or the whole page of someone, a group, an automation or the invites. -->
<script lang="ts">
  import { Swap } from '../../coastal';
  import Whole from '../settings/server/Backstage.svelte';
  import Place from './Place.svelte';
  import type { Stage } from './stage.svelte';
  let { stage }: { stage: Stage } = $props();
  const { n, room } = $derived(stage.at);
</script>

<!-- by hand: nothing moves here on the one canvas, which goes there by itself -->
<Swap by={stage.deep ? 'push' : undefined} id={stage.deep ? `${n} in` : `${n} ${n === 2 ? room : ''}`} what={{ deep: stage.deep, n, room }}>{#snippet children({ deep, n, room })}
  {#if deep}<Whole hub={stage.hub} path={deep} onpath={stage.page} />{:else}<Place {stage} {n} {room} />{/if}
{/snippet}</Swap>
