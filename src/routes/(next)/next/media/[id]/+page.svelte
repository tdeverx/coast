<script lang="ts">
  import { page } from '$app/state';
  import Sheet from '../../../../../next/page/Sheet.svelte';
  import { titled } from '../../../../../next/title/sheet.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key page.params.id}<Sheet fill={titled(page.params.id ?? '', undefined, page.url.searchParams.get('at') ?? undefined)} onname={(now) => (name = now)} />{/key}
