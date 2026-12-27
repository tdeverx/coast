<script lang="ts">
  import { page } from '$app/state';
  import Library from '../../../../next/library/Library.svelte';
  import NotYet from '../../../../next/NotYet.svelte';
  import { useBar } from '../../../../next/search/bar.svelte';
  const bar = useBar();
</script>

<svelte:head><title>{bar.here ? `${bar.here.name} · Coast` : 'Coast'}</title></svelte:head>
<!-- What someone looks at in the library of somebody else has no page here yet. -->
{#if bar.here && !page.url.searchParams.has('username')}{#key bar.here.id}<Library place={bar.here} />{/key}{:else}<NotYet />{/if}
