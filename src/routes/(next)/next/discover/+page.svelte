<script lang="ts">
  import { page } from '$app/state';
  import { discover } from '../../../../next/discover/sheet.svelte';
  import Sheet from '../../../../next/page/Sheet.svelte';
  import { useBar } from '../../../../next/search/bar.svelte';
  import type { PageData } from './$types';
  let { data }: { data: PageData } = $props();
  const bar = useBar();
</script>

<svelte:head><title>{bar.here ? `${bar.here.name} · Coast` : 'Coast'}</title></svelte:head>
{#key `${data.type} ${page.data.user?.id}`}<Sheet fill={discover(data.type, () => data)} />{/key}
