<!-- The hub while it is closed: what is going on, your friends in the order the hub has them, and Settings in the corner where the hub has it. Pressing one opens its page beside the strip, and the hub stays closed. Goes in the hub layer, before the hub. -->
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
  /** Among the faces a party is told by its picture. */
  const seen = (note: NoteContent): NoteContent => ({ ...note, faces: undefined, open: () => (note.id === 'server' ? hub.peek('backstage') : hub.peek('party', [note.id])) });
  const asked = $derived(hub.rows.filter(({ id }) => id.startsWith('ask')));
  const top = $derived<NoteContent[]>([
    { id: 'activity', icon: 'bell', title: 'Activity', news: hub.count || undefined, open: () => hub.peek('activity') },
    ...hub.pinned.map(seen),
    // One for all of them: which film it is about is for its page to say.
    ...(asked.length ? [{ id: 'requests', icon: 'ticket' as const, title: 'Requests', news: hub.running.pending.length, open: () => hub.peek('requests') }] : []),
  ]);
  const friends = $derived(hub.settings.now.social ? hub.friends.all.map(({ id, note }) => ({ ...note, open: () => hub.peek('friends', [id]) })) : []);
  const foot: NoteContent[] = [{ id: 'settings', icon: 'settings', title: 'Settings', open: () => hub.peek('settings') }];
  const here = $derived(there && !hub.open);
  const page = $derived.by((): SidePage | undefined => { const page = here ? pageOf(hub) : undefined; return page && { ...page, content: page.id === 'activity' ? yours : page.id === 'backstage/activity' ? theirs : drawn }; });
  const from = $derived(hub.friend ? `friend-${hub.friend}` : hub.place === 'backstage' ? 'server' : hub.place === 'party' ? hub.at[0] : hub.place);
  // Without a strip there is nowhere to stand. And what it was about can be over.
  const over = $derived(!hub.open && !!hub.place && (!there || (hub.place === 'party' || hub.place === 'requests') && !top.some(({ id }) => id === from)));
  $effect(() => { if (over) hub.home(); });
</script>

{#snippet drawn(_: boolean, page: SidePage)}<HubPage {hub} id={page.id} />{/snippet}
{#snippet yours(shown: boolean)}<Timeline label="Activity" moments={hub.history.own} now={hub.history.now} bind:looked={hub.looked.activity} {shown} />{/snippet}
{#snippet theirs(shown: boolean)}<Timeline label="Backstage activity" moments={hub.history.backstage} now={hub.history.now} bind:looked={hub.looked.backstage} {shown} />{/snippet}

<Rail label="Your hub, closed" {there} open={hub.open} {top} notes={friends} {foot} {page} {from} back={hub.at.length && !hub.friend && hub.place !== 'party' ? hub.out : undefined} onclose={hub.home} />
