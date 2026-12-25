<!-- What a page of the hub has in it, wherever it stands. Activity is drawn by who scrolls it. -->
<script lang="ts">
  import { Stack } from 'coastal';
  import type { Kind } from '../card/badges';
  import Where from '../card/Where.svelte';
  import Everyone from './Everyone.svelte';
  import type { Hub } from './hub.svelte';
  import Mini from './Mini.svelte';
  import One from './One.svelte';
  let { hub, id, whole }: {
    hub: Hub;
    /** Of `pageOf`. One that leaves goes on showing what it was, so it goes by its own. */
    id: string;
    /** Where the whole of it is. */
    whole?: string;
  } = $props();
  const path = $derived(id.split('/')), friend = $derived(path[0] === 'friends' && path[1] ? hub.friends.of(path[1]) : undefined);
</script>

{#if id === 'settings'}<Mini {hub} />
{:else if path[0] === 'settings' && path[1] === 'cards'}<Stack><Where kind={(path[2] ?? 'film') as Kind} onkind={(kind) => (hub.at = ['cards', kind])} /></Stack>
{:else if id === 'friends'}<Everyone friends={hub.friends} />
{:else if friend}<One {friend} {whole} friends={hub.friends} going={hub.may().parties ? hub.going : undefined} ongone={hub.out} />{/if}
