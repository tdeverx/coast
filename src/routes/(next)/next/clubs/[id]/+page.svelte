<script lang="ts">
  import { page } from '$app/state';
  import ClubPage from '../../../../../next/clubs/ClubPage.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<ClubPage id={page.params.id ?? ''} onname={(now) => (name = now)} />{/key}
