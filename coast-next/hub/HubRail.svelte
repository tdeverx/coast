<!-- The hub while it is closed: what is going on, your friends in the order the hub has them, and Settings in the corner where the hub has it. Pressing one opens the hub there. Goes in the hub layer, before the hub. -->
<script lang="ts">
  import { Rail, type NoteContent } from '../../coastal';
  import { friends as standin } from './standin';
  import type { Hub, HubPlace } from './sidebar.svelte';
  let { hub, there = true }: {
    hub: Hub;
    /** There is room for it and nothing else has the screen. */
    there?: boolean;
  } = $props();
  const to = (place?: HubPlace) => () => { hub.open = true; hub.place = place; };
  /** Among the faces a party is told by its picture. What it says and does is in the hub. */
  const seen = (note: NoteContent): NoteContent => ({ ...note, faces: undefined, open: note.open && note.id === 'server' ? to('backstage') : to() });
  const asked = $derived(hub.rows.filter(({ id }) => id.startsWith('ask')));
  const top = $derived<NoteContent[]>([
    { id: 'activity', icon: 'bell', title: 'Activity', news: hub.count || undefined, open: to('activity') },
    ...hub.rows.filter(({ id }) => id.startsWith('party')).map(seen),
    // One for all of them: which film it is about is for the hub to say.
    ...(asked.length ? [{ id: 'asks', icon: 'ticket' as const, title: 'Requests', news: hub.going.asks.length, open: to() }] : []),
    ...hub.rows.filter(({ id }) => id === 'server').map(seen),
  ]);
  const friends = $derived<NoteContent[]>(standin);
  const foot: NoteContent[] = [{ id: 'settings', icon: 'settings', title: 'Settings', open: to('settings') }];
</script>

<Rail label="Your hub, closed" {there} open={hub.open} {top} notes={friends} {foot} />
