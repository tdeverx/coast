<script lang="ts">
  import { page } from '$app/state';
  import Sheet from '../../../../../../next/page/Sheet.svelte';
  import { played } from '../../../../../../next/games/sheet.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<Sheet fill={played(page.params.id ?? '', true)} onname={(now) => (name = now)} />{/key}
