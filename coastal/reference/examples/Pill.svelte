<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { label: 'Your hub' }, same: ['over'] };
</script>
<script lang="ts">
  import { Bar, Button, Frame, Icon, Media, Pill, Stack, type NoteContent } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { morgan, notes } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  let said = $state.raw<NoteContent[]>([notes.ready]), next = 0, room = $state(0), over = $state(false);
  const all = Object.values(notes) as NoteContent[];
  const say = () => { const note = all[next++ % all.length]!; said = [{ ...note, id: `${note.id} ${next}` }, ...said]; };
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet bar()}<Bar leave={room} shown={!over}>{#snippet start()}<Button icon="bell" label="Say something" onclick={say} />{/snippet}</Bar>{/snippet}
{#snippet pill()}<Pill {...options} notes={said} onleave={(note) => (said = said.filter(({ id }) => id !== note.id))} onclick={() => change('pressed', !options.pressed)} bind:width={room} bind:over>
  <Stack across gap="nest"><Media size="control" shape="circle" art={morgan.face} name="" /><Icon name="left" /></Stack>
</Pill>{/snippet}
<Frame {content} {bar} {pill} />
