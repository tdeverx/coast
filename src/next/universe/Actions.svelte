<!-- What you can do with the title you are at, for the hero in the middle of the line. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Button } from 'coastal';
  import type { UniverseTitle } from '#lib/universes/model.js';
  import { canOf } from '../card/menu/can';
  import { changed } from '../card/menu/changed.svelte';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import { factsOf } from '../titles';
  import { playTitle } from './play';
  import { cardOf } from './shown';
  let { title }: { title: UniverseTitle } = $props();
  const can = $derived(canOf(page.data)), shown = $derived(cardOf(title)), facts = $derived(shown && { ...shown.facts, ...changed.of(shown.id) });
  const begun = $derived(!!title.item && (!!factsOf(title.item).left || (title.item.kind === 'season' && !title.seen && !!title.item.completedEpisodes)));
</script>

{#if shown && facts}
  {#key title.key}
    <TitleMenu title={shown} now={facts} {can} ahead={!title.have && can.request}>
      {#snippet children(menu, behind, _, it)}
        {#if title.have && can.play}<Button material="clear" icon="play" label={begun ? 'Resume' : 'Play'} onclick={() => void playTitle(title)} />
        {:else if facts.comes && it}<Button material="clear" icon="bell" label="Tell me" pressed={it.active.watchlist} whenOn={{ icon: 'check', label: 'You will hear' }} disabled={it.working} onclick={() => it.keep('watchlist')} />
        {:else if behind.request && !title.have}<Button material="clear" icon="download" label={facts.request === 'asked' ? 'Requested' : facts.request === 'coming' ? 'On its way' : 'Request'} menu={behind.request} />{/if}
        <!-- All of a season at once is asked about first, in the menu. -->
        {#if it && title.item?.kind === 'movie'}<Button bare material="none" icon="check" label="Mark as watched" pressed={it.active.watched} whenOn={{ icon: 'checkCircle', label: 'Watched' }} disabled={it.working || !!facts.comes} onclick={() => (it.active.watched ? it.unwatched() : it.watched('now'))} />{/if}
        {#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}
      {/snippet}
    </TitleMenu>
  {/key}
{/if}
