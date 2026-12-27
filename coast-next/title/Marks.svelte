<!-- What a hero can do with a title besides its main button: keep it, like it, and everything else. The same on every page. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button } from '../../coastal';
  import TitleMenu from '../card/TitleMenu.svelte';
  import { mine } from '../card/yours.svelte';
  import { madeOf, type Title } from '../search/brain/library';
  import { factsAt } from './library';
  let { title, saved, owner = false, featured = false, menu: given, onopen, onplay, onsave, onfeature }: {
    title: Title; saved: boolean;
    /** Looks after the server, so its menu has more in it. */
    owner?: boolean;
    /** Whether it stands on top of For You. */
    featured?: boolean;
    /** Its menu, where there already is one round all of it. */
    menu?: Snippet;
    onopen?: () => void; onplay: (start?: boolean) => void; onsave: () => void; onfeature?: () => void;
  } = $props();
  const now = $derived({ ...factsAt(title), ...mine.of(title.id), saved });
</script>

<Button bare material="none" icon="bookmark" label="Keep for later" pressed={saved} whenOn={{ label: 'Kept for later' }} onclick={onsave} />
<Button bare material="none" icon="heart" label="Like" pressed={!!now.liked} whenOn={{ label: 'Liked' }} onclick={() => mine.set(title.id, { liked: !now.liked })} />
{#snippet more(menu: Snippet | undefined)}{#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}{/snippet}
{#if given}{@render more(given)}{:else}
<TitleMenu {title} kind={madeOf(title)} {now} here={title.here} {owner} {featured} {onopen} {onplay} {onsave} {onfeature}>
  {#snippet children(menu)}{@render more(menu)}{/snippet}
</TitleMenu>
{/if}
