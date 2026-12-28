<!-- A page of Backstage as the sidebar asks for it. Until it is fetched, it says that it is on its way. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Waiting } from 'coastal';
  import type { Hub } from '../../hub/hub.svelte';
  import { bring, inside } from './bring.svelte';
  import { runningOf } from './running.svelte';
  let { hub, at }: { hub: Hub; at: string } = $props();
  const running = untrack(() => runningOf(hub)), Inside = $derived(inside());
  $effect(() => untrack(() => bring(running)));
</script>

{#if Inside && running.rest}<Inside {hub} {running} rest={running.rest} {at} />{:else}<Waiting as="tiles" />{/if}
