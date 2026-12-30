<!-- A page that could not be opened, said the way every page here says it. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import Lost from '../../next/Lost.svelte';
  import { Page } from 'coastal';
  const stage = $derived(page.status === 404 ? 'gone' as const : 'failed' as const);
</script>

<svelte:head><title>{stage === 'gone' ? 'Not here' : 'This didn’t load'} · Coast</title></svelte:head>
<Page>{#snippet hero()}<Lost {stage} onretry={() => void goto(page.url.href, { invalidateAll: true, replaceState: true })} />{/snippet}</Page>
