<script lang="ts">
  import { page } from '$app/state';
  import Sheet from '../../../../../../next/page/Sheet.svelte';
  import { music } from '../../../../../../next/music/sheet.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<Sheet fill={music(page.params.id ?? '')} onname={(now) => (name = now)} />{/key}
