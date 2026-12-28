<script lang="ts">
  import { page } from '$app/state';
  import MakerPage from '../../../../../next/makers/MakerPage.svelte';
</script>

<svelte:head><title>{page.params.name} · Coast</title></svelte:head>
{#key page.params.name}<MakerPage kind="networks" name={page.params.name ?? ''} whole={page.url.searchParams.get('view') === 'library'} />{/key}
