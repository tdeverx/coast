<script lang="ts">
  import { page } from '$app/state';
  import MakerGrid from '../../../../../next/makers/MakerGrid.svelte';
  import { maker } from '../../../../../next/makers/sheet.svelte';
  import Sheet from '../../../../../next/page/Sheet.svelte';
</script>

<svelte:head><title>{page.params.name} · Coast</title></svelte:head>
{#key page.params.name}{#if page.url.searchParams.get('view') === 'library'}<MakerGrid kind="networks" name={page.params.name ?? ''} />{:else}<Sheet fill={maker('networks', page.params.name ?? '')} />{/if}{/key}
