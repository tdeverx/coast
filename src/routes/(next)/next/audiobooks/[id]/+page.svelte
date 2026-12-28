<script lang="ts">
  import { page } from '$app/state';
  import Sheet from '../../../../../next/page/Sheet.svelte';
  import { spoken } from '../../../../../next/listening/sheet.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<Sheet fill={spoken(page.params.id ?? '')} onname={(now) => (name = now)} />{/key}
