<script lang="ts">
  import ForYou from '../../../../next/ForYou.svelte';
  import type { PageData } from './$types';
  let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>For You · Coast</title></svelte:head>
<ForYou {data} />
