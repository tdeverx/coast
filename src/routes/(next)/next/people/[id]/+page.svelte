<script lang="ts">
  import { page } from '$app/state';
  import PersonPage from '../../../../../next/makers/PersonPage.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<PersonPage id={Number(page.params.id)} onname={(now) => (name = now)} />{/key}
