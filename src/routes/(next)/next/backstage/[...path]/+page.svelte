<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import Canvas from '../../../../../next/automations/Canvas.svelte';
  import { useHub } from '../../../../../next/hub/hub.svelte';
  import { runningOf } from '../../../../../next/settings/backstage/running.svelte';
  import { isCanvas } from '../../../../../next/settings/backstage/parts';
  const hub = useHub(), path = $derived((page.params.path ?? '').split('/').filter(Boolean));
  // The way out goes back to its settings in the sidebar, over the page they were opened from.
  const back = () => { hub.see(`automations/${path[1]}`); void goto(runningOf(hub).from || '/for-you'); };
</script>

<svelte:head><title>Backstage · Coast</title></svelte:head>
<!-- Every other address of Backstage opens in the sidebar, which the frame sees to. -->
{#if isCanvas(path)}<Canvas id={path[1]!} onback={back} />{/if}
