<script lang="ts">
  import { page } from '$app/state';
  import CastPage from '../../../../../../next/makers/CastPage.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<CastPage id={page.params.id ?? ''} onname={(now) => (name = now)} />{/key}
