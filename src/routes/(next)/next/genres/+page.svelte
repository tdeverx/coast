<script lang="ts">
  import Library from '../../../../next/library/Library.svelte';
  import NotYet from '../../../../next/NotYet.svelte';
  import { useBar } from '../../../../next/search/bar.svelte';
  const bar = useBar();
</script>

<svelte:head><title>Genres · Coast</title></svelte:head>
<!-- Without movies and shows there are none. -->
{#if bar.here}<Library place={bar.here} />{:else}<NotYet />{/if}
