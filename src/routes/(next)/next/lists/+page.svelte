<script lang="ts">
  import { page } from '$app/state';
  import Library from '../../../../next/library/Library.svelte';
  import NotYet from '../../../../next/NotYet.svelte';
  const view = $derived(page.url.searchParams.get('view') ?? ''), one = $derived(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(view) ? view : undefined);
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
<!-- What someone kept, liked or made has another address, and this one leads there. Only one list has its page here. -->
{#if one}{#key one}<Library list={one} onname={(to) => { name = to; }} />{/key}{:else}<NotYet />{/if}
