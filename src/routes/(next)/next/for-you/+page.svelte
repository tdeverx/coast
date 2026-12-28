<script lang="ts">
  import { page } from '$app/state';
  import { forYou } from '../../../../next/for-you/sheet.svelte';
  import Sheet from '../../../../next/page/Sheet.svelte';
  import type { PageData } from './$types';
  let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>For You · Coast</title></svelte:head>
{#key page.data.user?.id}<Sheet fill={forYou(() => data)} />{/key}
