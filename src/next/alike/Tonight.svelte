<!-- What the two of you would both like and have not seen, large, with how well it fits each of you. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Button, Hero, type IconName } from 'coastal';
  import type { Alike } from '#lib/profile/alike.js';
  import { canOf } from '../card/menu/can';
  import { changed } from '../card/menu/changed.svelte';
  import type { Screen } from '../card/menu/screen.svelte';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import { useHub } from '../hub/hub.svelte';
  import { plays } from '../plays.svelte';
  import { heroOf, shownOf } from '../titles';
  let { pick, friend }: { pick: NonNullable<Alike['tonight']>; friend: Alike['friend'] } = $props();
  const hub = useHub(), can = $derived(canOf(page.data)), shown = $derived(shownOf(pick.item)), now = $derived({ ...shown.facts, ...changed.of(shown.id) });
  const top = $derived({ ...heroOf(shown.item!), path: 'For both of you', facts: [`You ${pick.you}%`, `${friend.name} ${pick.them}%`, pick.item.kind === 'movie' ? 'Movie' : 'Show', pick.fresh ? 'New to both' : 'New to you'] });
  let busy = $state(false);
  /** It begins here, and they are asked along. */
  async function watch() {
    busy = true;
    try { if (await plays.title(pick.item) !== false) await hub.going.invite(friend.id); } finally { busy = false; }
  }
  type Does = { icon: IconName; label: string; onclick: () => void; pressed?: boolean; disabled?: boolean; busy?: boolean };
  /** What someone may do, and the first of it is the main one. */
  const does = (it?: Screen): Does[] => [
    ...(hub.may().parties && can.play && pick.item.available ? [{ icon: 'play' as const, label: `Watch it with ${friend.name}`, busy, onclick: () => void watch() }] : []),
    ...(hub.planning.can ? [{ icon: 'calendar' as const, label: 'Plan an evening', onclick: () => hub.planning.begin({ titles: [pick.item], friends: [friend.id] }) }] : []),
    ...(it && can.keep ? [{ icon: 'bookmark' as const, label: 'Keep for later', pressed: it.active.watchlist, disabled: it.working, onclick: () => void it.keep('watchlist') }] : []),
  ];
</script>

<Hero titles={[top]}>
  {#snippet actions()}{#key shown.id}<TitleMenu title={shown} {now} {can}>{#snippet children(_menu, _behind, _request, it)}
    {#each does(it) as one, i (one.icon)}{#if i}<Button bare material="none" {...one} />{:else}<Button material="clear" {...one} />{/if}{/each}
  {/snippet}</TitleMenu>{/key}{/snippet}
</Hero>
