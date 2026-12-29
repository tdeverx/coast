<!-- Concept piece: what stands on the page of Backstage in the sidebar, under what waits for an answer. Who watches, and what the server needs. -->
<script lang="ts">
  import { Cell, Cells, Rows, Stack, type NoteContent } from '../../../coastal';
  import { from } from '../../for-you/media';
  import { face } from '../../hub-rows/going.svelte';
  import type { Hub } from '../../hub/sidebar.svelte';
  import type { Welcome } from '../welcome.svelte';
  let { welcome, hub }: { welcome: Welcome; hub: Hub } = $props();
  const film = (id: string) => from(0).find((title) => title.id === id)!;
  /** Everyone who watches. The one that is picked says more, and one that was stopped can still be brought back. */
  const watching = $derived(welcome.streams.map((one): NoteContent => {
    const { name, wide } = film(one.title), open = () => { welcome.picked = welcome.picked === one.who ? undefined : one.who; };
    if (one.who === welcome.stopped) return { id: one.who, title: `Stopped for ${one.who}`, line: name, faces: [face(one.who)], big: false, actions: [{ text: 'Undo', run: welcome.back }] };
    const picked = welcome.picked === one.who;
    return { id: one.who, title: one.who, line: picked ? `${name}. ${one.how}, ${one.where}` : name, art: wide, faces: [face(one.who)], done: one.done, big: picked, open, actions: picked ? [{ text: 'Stop', icon: 'stop', tone: 'danger', run: () => welcome.stop(one.who) }] : [] };
  }));

  let job = $state<'wrong' | 'busy' | 'fine'>('wrong'), copied = $state(false);
  /** by hand: long enough to see it at work */
  const work = 2600;
  const again = () => { job = 'busy'; setTimeout(() => { job = 'fine'; }, work); };
  const copy = () => { copied = true; setTimeout(() => { copied = false; }, work); };
</script>

<Stack>
  <Rows named label="Playing now" notes={watching} />
  <Cells title="Look after">
    <Cell icon={job === 'wrong' ? 'warning' : 'checkCircle'} tone={job === 'wrong' ? 'warning' : job === 'fine' ? 'success' : undefined} label="Jobs" busy={job === 'busy'} value={{ wrong: '1 failed', busy: 'Trying again', fine: 'All done' }[job]} hint="Try it again" onclick={() => { if (job === 'wrong') again(); }} />
    <Cell icon="ticket" label="Invite" value={copied ? 'Copied' : '1 unused'} hint="Copy its link" onclick={copy} />
    <Cell icon="link" label="Shared links" value="2 open" opens onclick={() => hub.into(['server'])} />
  </Cells>
</Stack>
