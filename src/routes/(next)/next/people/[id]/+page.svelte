<script lang="ts">
  import { page } from '$app/state';
  import PersonGrid from '../../../../../next/makers/PersonGrid.svelte';
  import { person } from '../../../../../next/makers/sheet.svelte';
  import Sheet from '../../../../../next/page/Sheet.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}{#if page.url.searchParams.get('view') === 'library'}<PersonGrid id={Number(page.params.id)} onname={(now) => (name = now)} />{:else}<Sheet fill={person(Number(page.params.id))} onname={(now) => (name = now)} />{/if}{/key}
