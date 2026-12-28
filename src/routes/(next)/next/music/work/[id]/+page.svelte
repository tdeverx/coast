<script lang="ts">
  import { page } from '$app/state';
  import Music from '../../../../../../next/music/Music.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<Music id={page.params.id ?? ''} onname={(now) => (name = now)} />{/key}
