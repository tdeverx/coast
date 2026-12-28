<script lang="ts">
  import { page } from '$app/state';
  import WorldPage from '../../../../../next/world/WorldPage.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<WorldPage id={page.params.id ?? ''} onname={(now) => (name = now)} />{/key}
