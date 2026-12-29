<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import Canvas from '../../../../../next/automations/Canvas.svelte';
  import { useHub } from '../../../../../next/hub/hub.svelte';
  import { runningOf } from '../../../../../next/settings/backstage/running.svelte';
  import { AWARDS, isCanvas } from '../../../../../next/settings/backstage/parts';
  const hub = useHub(), path = $derived((page.params.path ?? '').split('/').filter(Boolean)), awards = $derived(path.join('/') === AWARDS);
  /** Only for whoever looks at them: they bring all that draws in 3D. */
  const awardsOf = () => import('../../../../../next/awards/Awards.svelte');
  // The way out goes back to where it stands in the sidebar, over the page it was opened from.
  const back = () => { hub.see(awards ? 'library' : `automations/${path[1]}`); void goto(runningOf(hub).from || '/for-you'); };
</script>

<svelte:head><title>{awards ? 'Award studio' : 'Backstage'} · Coast</title></svelte:head>
<!-- Every other address of Backstage opens in the sidebar, which the frame sees to. -->
{#if awards}{#await awardsOf() then { default: Awards }}<Awards onback={back} />{/await}
{:else if isCanvas(path)}<Canvas id={path[1]!} onback={back} />{/if}
