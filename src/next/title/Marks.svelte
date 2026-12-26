<!-- What a hero can do with a title besides its main button: keep it, like it, and everything else its card can, rating and requesting among it. The same on every page. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Button } from 'coastal';
  import type { MediaView } from '#lib/ui/types.js';
  import { canOf } from '../card/menu/can';
  import { changed } from '../card/menu/changed.svelte';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import { shownOf } from '../titles';
  let { item }: { item: MediaView } = $props();
  const title = $derived(shownOf(item)), now = $derived({ ...title.facts, ...changed.of(title.id) }), can = $derived(canOf(page.data));
</script>

<TitleMenu {title} {now} {can}>
  {#snippet children(menu, _, __, it)}
    {#if it}
      <Button bare material="none" icon="bookmark" label="Keep for later" pressed={it.active.watchlist} whenOn={{ label: 'Kept for later' }} disabled={it.working} onclick={() => it.keep('watchlist')} />
      <Button bare material="none" icon="heart" label="Like" pressed={it.active.favourite} whenOn={{ label: 'Liked' }} disabled={it.working} onclick={() => it.keep('favourite')} />
    {/if}
    {#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}
  {/snippet}
</TitleMenu>
