<script lang="ts">
  import Discover from '../../../../next/discover/Discover.svelte';
  import { useBar } from '../../../../next/search/bar.svelte';
  import type { PageData } from './$types';
  let { data }: { data: PageData } = $props();
  const bar = useBar();
</script>

<svelte:head><title>{bar.here ? `${bar.here.name} · Coast` : 'Coast'}</title></svelte:head>
{#key data.type}<Discover type={data.type} heroes={data.heroes} featured={data.featured} />{/key}
