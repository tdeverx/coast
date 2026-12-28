<script lang="ts">
  import { page } from '$app/state';
  import UniversePage from '../../../../../next/universe/UniversePage.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<UniversePage id={page.params.id ?? ''} onname={(now) => (name = now)} />{/key}
