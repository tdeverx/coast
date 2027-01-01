<script lang="ts">
  import { page } from '$app/state';
  import Alike from '../../../../../next/alike/Alike.svelte';
  import History from '../../../../../next/history/History.svelte';
  import Sheet from '../../../../../next/page/Sheet.svelte';
  import { profile } from '../../../../../next/profile/sheet.svelte';
  let name = $state('');
</script>

<svelte:head><title>{name ? `${name} · Coast` : 'Coast'}</title></svelte:head>
{#key `${page.data.user?.id} ${page.params.username}`}
  {#if page.url.searchParams.get('view') === 'history'}<History username={page.params.username!} onname={now => (name = now)} />
  {:else if page.url.searchParams.get('view') === 'alike'}<Alike username={page.params.username!} onname={now => (name = now)} />
  {:else}<Sheet fill={profile(page.params.username!)} onname={now => (name = now)} />{/if}
{/key}
