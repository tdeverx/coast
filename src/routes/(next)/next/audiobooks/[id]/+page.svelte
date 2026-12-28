<script lang="ts">
  import { page } from '$app/state';
  import Audiobook from '../../../../../next/listening/Audiobook.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<Audiobook id={page.params.id ?? ''} onname={(now) => (name = now)} />{/key}
