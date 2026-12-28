<script lang="ts">
  import { page } from '$app/state';
  import Games from '../../../../../../next/games/Games.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<Games id={page.params.id ?? ''} as="achievements" onname={(now) => (name = now)} />{/key}
