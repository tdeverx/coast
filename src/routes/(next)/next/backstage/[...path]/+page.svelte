<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import Backstage from '../../../../../next/settings/backstage/Backstage.svelte';
  const path = $derived((page.params.path ?? '').split('/').filter(Boolean));
</script>

<svelte:head><title>Backstage · Coast</title></svelte:head>
<Backstage {path} onpath={(to) => void goto(`/backstage/${to.map(encodeURIComponent).join('/')}`)} />
