<script lang="ts">
  import { page } from '$app/state';
  import TitlePage from '../../../../../next/title/TitlePage.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<TitlePage id={page.params.id ?? ''} onname={(now) => (name = now)} />{/key}
