<!-- What can be done with a title on top of its page. The main one can say something else, like where it starts, and what else there is stands behind it. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, type IconName } from '../../coastal';
  import TitleMenu from '../card/TitleMenu.svelte';
  import { mine } from '../card/yours.svelte';
  import { madeOf, type Title } from '../search/brain/library';
  import { stateOf } from './data';
  import type { Does } from './ideas.svelte';
  let { title, does, icon = 'play', label, onplay, back, onback, extra }: { title: Title; does: Does; icon?: IconName; label?: string; onplay?: () => void; /** Says where the last button goes, and it is only there with it. */ back?: string; onback?: () => void; extra?: Snippet } = $props();
  const now = $derived({ ...stateOf(title), saved: does.saved(title.id) }), asked = $derived(now.request === 'asked');
</script>

<TitleMenu {title} kind={madeOf(title)} {now} here={title.here} owner onplay={(start) => does.play(title, start)} onsave={() => does.keep(title.id)}>
  {#snippet children(menu, behind)}
    {#if label}<Button material="clear" {icon} {label} onclick={onplay} />
    {:else if title.here}<Button material="clear" icon="play" label={now.left ? 'Resume' : now.watched ? 'Watch again' : 'Play'} onclick={() => does.play(title)} />
    {:else}<Button material="clear" icon={asked ? 'check' : 'download'} label={asked ? 'Requested' : 'Request'} menu={behind.request} onclick={behind.request ? undefined : () => mine.set(title.id, { request: 'asked' })} />{/if}
    {@render extra?.()}
    {#if does.plan}<Button bare material="none" icon="party" label="Plan a party" onclick={does.plan} />{/if}
    <Button bare material="none" icon="bookmark" label="Keep for later" pressed={now.saved} whenOn={{ label: 'Kept for later' }} onclick={() => does.keep(title.id)} />
    <Button bare material="none" icon="heart" label="Like" pressed={!!now.liked} whenOn={{ label: 'Liked' }} onclick={() => mine.set(title.id, { liked: !now.liked })} />
    {#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}
    {#if back}<Button bare material="none" icon="close" label={back} onclick={onback} />{/if}
  {/snippet}
</TitleMenu>
