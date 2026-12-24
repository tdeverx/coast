<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { label: 'Your hub' }, same: ['over', 'you'] };
</script>
<script lang="ts">
  import { Badge, Bar, Button, Edge, Frame, Pill, Side, type NoteContent } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import Lines from '../parts/Lines.svelte';
  import { morgan, notes } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  let said = $state.raw<NoteContent[]>([notes.ready]), next = 0, room = $state(0), over = $state(false);
  const all = Object.values(notes) as NoteContent[];
  const say = () => { const note = all[next++ % all.length]!; said = [{ ...note, id: `${note.id} ${next}` }, ...said]; };
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet bar()}<Bar leave={room} shown={!over}>{#snippet start()}<Button icon="bell" label="Say something" onclick={say} />{/snippet}</Bar>{/snippet}
{#snippet pill()}<Pill you={{ name: morgan.name, art: morgan.face, status: { label: 'Online', tone: 'success' } }} {...options} notes={said} onleave={(note) => (said = said.filter(({ id }) => id !== note.id))} onclick={() => change('pressed', !options.pressed)} bind:width={room} bind:over>
  {#snippet beside(connected)}<Button bare icon="settings" label="Settings" {connected} onclick={say} />{/snippet}
  <Badge count={3} />
</Pill>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={options.pressed} />{/snippet}
{#snippet hub()}<Side label="Your hub" open={options.pressed} onclose={() => change('pressed', false)}><Lines /></Side>{/snippet}
<Frame {content} {bar} {blur} {hub} {pill} />
