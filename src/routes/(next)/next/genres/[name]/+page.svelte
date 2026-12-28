<script lang="ts">
  import { page } from '$app/state';
  import Genre from '../../../../../next/genres/Genre.svelte';
  import { genre } from '../../../../../next/genres/sheet.svelte';
  import Sheet from '../../../../../next/page/Sheet.svelte';
</script>

<svelte:head><title>{page.params.name} · Coast</title></svelte:head>
{#key page.params.name}{#if page.url.searchParams.get('view') === 'library'}<Genre name={page.params.name ?? ''} />{:else}<Sheet fill={genre(page.params.name ?? '')} />{/if}{/key}
