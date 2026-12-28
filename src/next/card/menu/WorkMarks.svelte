<!-- What the top of a page can do with music, a book, a comic or a game besides its main button: keep it, like it, and everything else its card can. -->
<script lang="ts">
  import { Button, Rating } from 'coastal';
  import type { Catalogue } from './catalogue.svelte';
  import type { Thing } from './catalogue-offers';
  import CatalogueMenu from './CatalogueMenu.svelte';
  import Opens from './Opens.svelte';
  import { told } from '../../notes/told';
  let { thing, stars = false, keeps = true }: { thing: Thing; /** Your stars stand first, for what is behind you. */ stars?: boolean; /** Keeping it for later stands beside the rest, and not only in the menu. */ keeps?: boolean } = $props();
  const run = async (task: ReturnType<Catalogue['save']>) => { const done = await task; if (!done.ok && done.why) told.failed(thing.name, new Error(done.why)); };
</script>

<CatalogueMenu {thing}>
  {#snippet children(menu, _behind, _request, _screen, it)}
    <!-- The page shows what is so now, so it asks before anyone opens the menu. -->
    <Opens onopen={it.open} onclose={it.stop} />
    {#if it.can.keep}
      {#if stars}<Rating label="Your stars" value={it.now.rating ?? 0} disabled={it.busy} onchange={(rating) => run(it.rate(rating))} />{/if}
      {#if keeps}<Button bare material="none" icon="bookmark" label="Keep for later" pressed={it.now.saved} whenOn={{ label: 'Kept for later' }} disabled={it.busy} onclick={() => run(it.save())} />{/if}
      <Button bare material="none" icon="heart" label="Like" pressed={it.now.liked} whenOn={{ label: 'Liked' }} disabled={it.busy} onclick={() => run(it.like())} />
    {/if}
    {#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}
  {/snippet}
</CatalogueMenu>
