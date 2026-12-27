<!-- The hub while it is closed: your friends in the order the hub has them, at the foot Settings, and under that Backstage in a pill of its own, with what is new and what waits there. What is going on, what is new and what waits for you is in the pill on top of it. Pressing one opens its page beside the strip, and the hub stays closed. Goes in the hub layer, before the hub. -->
<script lang="ts">
  import { Rail, Timeline, type NoteContent, type SidePage } from '../../coastal';
  import HubPage from './HubPage.svelte';
  import { pageOf } from './pages';
  import type { Hub } from './sidebar.svelte';
  let { hub, there = true }: {
    hub: Hub;
    /** There is room for it and nothing else has the screen. */
    there?: boolean;
  } = $props();
  const friends = $derived(hub.settings.now.social ? hub.friends.all.map(({ id, name, note }) => ({ ...note, actions: [hub.friends.pinned({ id }) ? { text: `Unpin ${name}`, icon: 'unpin' as const, run: () => hub.friends.pin({ id }) } : { text: `Pin ${name} to the top`, icon: 'pin' as const, run: () => hub.friends.pin({ id }) }], open: () => hub.peek('friends', [id]) })) : []);
  const server = $derived(hub.pinned.find(({ id }) => id === 'server')), last = $derived(server && { ...server, open: () => hub.peek('backstage') });
  const foot: NoteContent[] = [{ id: 'settings', icon: 'settings', title: 'Settings', open: () => hub.peek('settings') }];
  const page = $derived.by((): SidePage | undefined => { const page = there && !hub.open ? pageOf(hub) : undefined; return page && { ...page, content: page.id === 'backstage/activity' ? theirs : drawn }; });
  /** A party is in the pill on top. */
  const from = $derived(hub.place === 'party' ? undefined : hub.friend ? `friend-${hub.friend}` : hub.place === 'backstage' ? 'server' : hub.place);
  // Without a strip there is nowhere to stand.
  $effect(() => { if (!there && !hub.open && hub.place) hub.home(); });
</script>

{#snippet drawn(_: boolean, page: SidePage)}<HubPage {hub} id={page.id} whole={page.href} strip />{/snippet}
{#snippet theirs(shown: boolean)}<Timeline label="Backstage activity" moments={hub.history.backstage} now={hub.history.now} bind:looked={hub.looked.backstage} {shown} />{/snippet}

<Rail label="Your hub, closed" {there} open={hub.open} notes={friends} {foot} {last} {page} {from} back={hub.at.length > (hub.place === 'party' ? 1 : 0) && !hub.friend ? hub.out : undefined} onclose={hub.home} />
