<script lang="ts">
  import { page } from '$app/state';
  import { forYou } from '../../../../next/for-you/sheet.svelte';
  import { friends } from '../../../../next/together/sheet.svelte';
  import Sheet from '../../../../next/page/Sheet.svelte';
  import Wall from '../../../../next/taste/Wall.svelte';
  import type { PageData } from './$types';
  let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>{data.taste ? 'Your taste' : data.friends ? 'Friends' : 'For You'} · Coast</title></svelte:head>
{#if data.taste}<Wall />
{:else}{#key `${page.data.user?.id}/${data.friends}`}<Sheet fill={data.friends ? friends : forYou(() => data)} />{/key}{/if}
