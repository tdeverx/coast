<script lang="ts">
  import { page } from '$app/state';
  import { outside } from '../../../../../../../next/page/outside.svelte';
  import Sheet from '../../../../../../../next/page/Sheet.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
<!-- The same address as in the classic interface, for what Coast doesn't have yet. -->
{#key page.url.pathname}<Sheet fill={outside(page.url.pathname, 'game')} onname={(now) => (name = now)} />{/key}
