<script lang="ts">
  import Library from '../../../../next/library/Library.svelte';
  import NotYet from '../../../../next/NotYet.svelte';
  import { useBar } from '../../../../next/search/bar.svelte';
  const bar = useBar();
</script>

<svelte:head><title>{bar.here ? `${bar.here.name} · Coast` : 'Coast'}</title></svelte:head>
<!-- What someone planned has no page here yet. Only what comes out soon does. -->
{#if bar.here}{#key bar.here.id}<Library place={bar.here} />{/key}{:else}<NotYet />{/if}
