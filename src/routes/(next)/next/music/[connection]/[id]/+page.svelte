<!-- Music as the server it is on calls it. Coast knows which work of its own that is, and there its page is. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { api } from '#lib/ui/client.js';
  import NotYet from '../../../../../../next/NotYet.svelte';
  let lost = $state(false);
  $effect(() => {
    const { connection, id } = page.params, gone = new AbortController();
    lost = false;
    void api<{ item: { workId?: string } }>(`providers/${connection}/music/${encodeURIComponent(id ?? '')}`, undefined, 'GET', { signal: gone.signal })
      .then(({ item }) => (item.workId ? goto(`/music/work/${item.workId}`, { replaceState: true }) : Promise.reject(new Error('No work of Coast’s own')))).catch(() => { if (!gone.signal.aborted) lost = true; });
    return () => gone.abort();
  });
</script>

<svelte:head><title>Coast</title></svelte:head>
{#if lost}<NotYet />{/if}
