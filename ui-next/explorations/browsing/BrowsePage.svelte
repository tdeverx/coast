<!-- Four of Coast's pages done the new way. Everything else is the shared frame's own page. -->
<script lang="ts">
  import AppPage from '../demo/pages/AppPage.svelte'; import type { Page } from '../demo/coast.svelte'; import { sceneOf } from './browse.svelte'; import Pick from './Pick.svelte'; import Flick from './Flick.svelte'; import Spin from './Spin.svelte'; import Lists from './Lists.svelte'; import ForYou from './ForYou.svelte';
  let { page: given, phone }: { page: Page; phone: boolean } = $props(); const page = $state.snapshot(given) as Page, scene = sceneOf(page);
</script>
{#if scene === 'pick'}<Pick {phone} />{:else if scene === 'albums' || scene === 'collections'}<Flick what={scene} {phone} />{:else if scene === 'episodes' && page.kind === 'title'}<Spin show={page.id} {phone} />{:else if scene === 'queue'}<Spin {phone} />{:else if scene === 'lists'}<Lists {phone} />{:else if page.kind === 'place' && page.medium === 'watch' && page.name === 'For You'}<ForYou {phone} />{:else}<AppPage {page} {phone} />{/if}
