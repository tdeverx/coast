<script lang="ts">
  import { page } from '$app/state';
  import Sheet from '../../../../../../next/page/Sheet.svelte';
  import { pictured } from '../../../../../../next/title/gallery.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<Sheet fill={pictured(page.params.id ?? '')} onname={(now) => (name = now)} />{/key}
