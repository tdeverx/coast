<script lang="ts">
  import { page } from '$app/state';
  import Genre from '../../../../../next/genres/Genre.svelte';
  import Rows from '../../../../../next/genres/Rows.svelte';
</script>

<svelte:head><title>{page.params.name} · Coast</title></svelte:head>
{#key page.params.name}{#if page.url.searchParams.get('view') === 'library'}<Genre name={page.params.name ?? ''} />{:else}<Rows name={page.params.name ?? ''} />{/if}{/key}
