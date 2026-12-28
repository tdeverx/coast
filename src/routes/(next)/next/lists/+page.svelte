<script lang="ts">
  import { page } from '$app/state';
  import Library from '../../../../next/library/Library.svelte';
  import NotYet from '../../../../next/NotYet.svelte';
  import { useBar } from '../../../../next/search/bar.svelte';
  const bar = useBar(), view = $derived(page.url.searchParams.get('view') ?? ''), one = $derived(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(view) ? view : undefined);
  let name = $state('');
</script>

<svelte:head><title>{bar.here || name ? `${bar.here?.name ?? name} · Coast` : 'Coast'}</title></svelte:head>
<!-- What was liked or collected has the same address, and no page here yet. -->
{#if bar.here}{#key bar.here.id}<Library place={bar.here} />{/key}{:else if one}{#key one}<Library list={one} onname={(to) => { name = to; }} />{/key}{:else}<NotYet />{/if}
