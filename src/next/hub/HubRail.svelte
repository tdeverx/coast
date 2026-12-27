<!-- The hub while it is closed: your friends in the order the hub has them, and at the foot Settings. Pressing one opens its page beside the strip, and the hub stays closed. Goes in the hub layer, before the hub. -->
<script lang="ts">
  import { Rail, type NoteContent, type SidePage } from 'coastal';
  import type { Hub } from './hub.svelte';
  import HubPage from './HubPage.svelte';
  import { pageOf } from './pages';
  let { hub, there = true }: {
    hub: Hub;
    /** There is room for it and nothing else has the screen. */
    there?: boolean;
  } = $props();
  const friends = $derived(hub.may().social ? hub.friends.all.map(({ id, name, note }) => ({ ...note, actions: [hub.friends.pinned({ id }) ? { text: `Unpin ${name}`, icon: 'unpin' as const, run: () => hub.friends.pin({ id }) } : { text: `Pin ${name} to the top`, icon: 'pin' as const, run: () => hub.friends.pin({ id }) }], open: () => hub.peek('friends', [id]) })) : []);
  const foot: NoteContent[] = [{ id: 'settings', icon: 'settings', title: 'Settings', open: () => hub.peek('settings') }];
  /** Activity stays in the hub itself: beside the strip there is no bell. */
  const page = $derived.by((): SidePage | undefined => { const page = there && !hub.open && hub.place !== 'activity' ? pageOf(hub) : undefined; return page && { ...page, content: drawn }; });
  /** A party is in the pill on top. */
  const from = $derived(hub.place === 'party' ? undefined : hub.friend ? `friend-${hub.friend}` : hub.place);
  // Without a strip there is nowhere to stand.
  $effect(() => { if (!there && !hub.open && hub.place) hub.home(); });
</script>

{#snippet drawn(_: boolean, page: SidePage)}<HubPage {hub} id={page.id} whole={page.href} strip />{/snippet}

<Rail label="Your hub, closed" {there} open={hub.open} notes={friends} {foot} {page} {from} back={hub.at.length > (hub.place === 'party' ? 1 : 0) && !hub.friend ? hub.out : undefined} onclose={hub.home} />
