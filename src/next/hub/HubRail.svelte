<!-- The hub while it is closed: your friends in the order the hub has them, and at the foot Settings, with Backstage's pill under it for whoever runs the server. Pressing one opens its page beside the strip, and the hub stays closed. Goes in the hub layer, before the hub. -->
<script lang="ts">
  import { Cell, Cells, Empty, Rail, Stack, Timeline, type NoteContent, type SidePage } from 'coastal';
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
  /** Only whoever runs the server has it. What needs them comes out of it, the rest is its number. */
  const server = $derived(hub.pinned.find(({ id }) => id === 'server')), last = $derived(server && { ...server, open: hub.serve });
  const told = $derived(hub.told());
  $effect(() => { hub.strip = there && !!server; return () => { hub.strip = false; }; });
  /** Activity stays in the hub itself: beside the strip there is no bell. */
  const page = $derived.by((): SidePage | undefined => { const page = there && !hub.open && hub.place !== 'activity' ? pageOf(hub) : undefined; return page && { ...page, content: page.id === 'backstage' ? servers : drawn }; });
  /** A party is in the pill on top. */
  const from = $derived(hub.place === 'party' ? undefined : hub.friend ? `friend-${hub.friend}` : hub.place === 'backstage' ? 'server' : hub.place);
  // Without a strip there is nowhere to stand.
  $effect(() => { if (!there && !hub.open && hub.place) hub.home(); });
</script>

{#snippet drawn(_: boolean, page: SidePage)}<HubPage {hub} id={page.id} whole={page.href} strip />{/snippet}
{#snippet servers(shown: boolean)}<Stack>
  {#if told?.backstage.length}<Timeline label="Backstage" moments={told.backstage} now={told.now} bind:looked={told.looked.backstage} {shown} onearlier={() => void told.more('backstage')} />
  {:else}<Empty icon="server" title="All quiet" line="What Coast does by itself, and what needs you, shows up here." />{/if}
  <Cells label="More"><Cell icon="server" label="All of Backstage" opens onclick={server?.open} /></Cells>
</Stack>{/snippet}

<Rail label="Your hub, closed" {there} open={hub.open} notes={friends} {foot} {last} news={told?.said.backstage} onleave={(note, sent) => told?.leave(note, sent)} {page} {from} back={hub.at.length > (hub.place === 'party' ? 1 : 0) && !hub.friend ? hub.out : undefined} onclose={hub.home} />
