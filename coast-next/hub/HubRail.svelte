<!-- The hub while it is closed: your friends in the order the hub has them, and at the foot what waits for an answer, Backstage, and Settings in the corner where the hub has it. What is going on and what is new is in the pill on top of it. Pressing one opens its page beside the strip, and the hub stays closed. Goes in the hub layer, before the hub. -->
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
  const friends = $derived(hub.settings.now.social ? hub.friends.all.map(({ id, note }) => ({ ...note, open: () => hub.peek('friends', [id]) })) : []);
  const asks = $derived(hub.rows.some(({ id }) => id.startsWith('ask'))), server = $derived(hub.pinned.find(({ id }) => id === 'server'));
  const foot = $derived<NoteContent[]>([
    // One for all of them: which film it is about is for its page to say.
    ...(asks ? [{ id: 'requests', icon: 'ticket' as const, title: 'Requests', news: hub.running.pending.length, open: () => hub.peek('requests') }] : []),
    ...(server ? [{ ...server, open: () => hub.peek('backstage') }] : []),
    { id: 'settings', icon: 'settings', title: 'Settings', open: () => hub.peek('settings') },
  ]);
  const page = $derived.by((): SidePage | undefined => { const page = there && !hub.open ? pageOf(hub) : undefined; return page && { ...page, content: page.id === 'backstage/activity' ? theirs : drawn }; });
  const from = $derived(hub.friend ? `friend-${hub.friend}` : hub.place === 'backstage' ? 'server' : hub.place);
  // Without a strip there is nowhere to stand. And the last request can be answered.
  const over = $derived(!hub.open && !!hub.place && (!there || (hub.place === 'requests' && !asks)));
  $effect(() => { if (over) hub.home(); });
</script>

{#snippet drawn(_: boolean, page: SidePage)}<HubPage {hub} id={page.id} />{/snippet}
{#snippet theirs(shown: boolean)}<Timeline label="Backstage activity" moments={hub.history.backstage} now={hub.history.now} bind:looked={hub.looked.backstage} {shown} />{/snippet}

<Rail label="Your hub, closed" {there} open={hub.open} notes={friends} {foot} {page} {from} back={hub.at.length && !hub.friend ? hub.out : undefined} onclose={hub.home} />
