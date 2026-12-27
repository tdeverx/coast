<script lang="ts">
  import NotYet from '../../../../next/NotYet.svelte';
  import { useBar } from '../../../../next/search/bar.svelte';
  const bar = useBar();
</script>

<svelte:head><title>{bar.here ? `${bar.here.name} · Coast` : 'Coast'}</title></svelte:head>
<NotYet />
