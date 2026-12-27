<!-- What a page of the hub has in it, wherever it stands. The two timelines are drawn by who scrolls them. -->
<script lang="ts">
  import { screen, Stack } from '../../coastal';
  import Everyone from '../friends/Everyone.svelte';
  import One from '../friends/One.svelte';
  import Party from '../hub-rows/Party.svelte';
  import Mini from '../settings/Mini.svelte';
  import Quick from '../settings/server/Quick.svelte';
  import Yours from '../settings/yours/Yours.svelte';
  import type { Hub } from './sidebar.svelte';
  let { hub, id, whole, strip = false }: {
    hub: Hub;
    /** Of `pageOf`. One that leaves goes on showing what it was, so it goes by its own. */
    id: string;
    /** Where the whole of it is. */
    whole?: string;
    /** Beside the strip, not in the sidebar. */
    strip?: boolean;
  } = $props();
  const path = $derived(id.split('/')), friend = $derived(path[0] === 'friends' && path[1] ? hub.friends.of(path[1]) : undefined), party = $derived(path[0] === 'party' ? hub.going.page(path[1]!) : undefined);
</script>

{#snippet settings()}<Yours path={path.slice(1)} me={hub.me} mine={hub.mine} running={hub.running} settings={hub.settings} themes={hub.themes} managed={hub.managed} onopen={(at) => (hub.at = at)} onback={hub.out} onmake={hub.makes} along={hub.along} onautomation={hub.opens && ((id) => { hub.opens?.(id); if (screen.narrow) hub.open = false; })} />{/snippet}
<!-- Rows of cards run past the margins, which they cannot do in a `Stack`. -->
{#if id === 'settings'}<Mini settings={hub.settings} mine={hub.mine} me={hub.me} theme={hub.themes.now?.name} managed={hub.managed} onopen={(tab) => (hub.at = [tab])} />
{:else if path[0] === 'settings'}{#if path.includes('picture')}{@render settings()}{:else}<Stack>{@render settings()}</Stack>{/if}
{:else if party}<Party {hub} {party} {strip} />
{:else if id === 'friends'}<Everyone friends={hub.friends} />
{:else if friend}<One {friend} {whole} friends={hub.friends} going={hub.going} ongone={hub.out} />
{:else if id === 'backstage'}<Quick running={hub.running} news={hub.news.backstage} onactivity={() => (hub.at = ['activity'])} />{/if}
