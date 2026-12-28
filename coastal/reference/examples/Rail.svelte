<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { label: 'Example', there: true } };
</script>
<script lang="ts">
  import { Button, Dock, Edge, Frame, Rail, Rows, Side, Stack, type NoteContent, type SidePage } from '../../index';
  import { notes, people } from '../made-up';
  import Behind from '../parts/Behind.svelte';
  import Lines from '../parts/Lines.svelte';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  let from = $state<NoteContent['id']>();
  const press = (id: string) => () => { from = from === id ? undefined : id; };
  const everyone: NoteContent[] = people.map(({ id, name, line, face }) => ({ id, title: name, line, faces: [{ name, art: face }], open: press(id) }));
  const foot: NoteContent[] = [{ id: 'settings', title: 'Settings', icon: 'settings', open: press('settings') }];
  const last: NoteContent = { id: 'server', title: 'Server', line: 'All is well', icon: 'server', news: 2, open: press('server') };
  let said = $state.raw<NoteContent[]>([]), next = 0;
  const all = Object.values(notes) as NoteContent[];
  const say = () => { const note = all[next++ % all.length]!; said = [{ ...note, id: `${note.id} ${next}` }, ...said]; };
  const pressed = $derived([...everyone, ...foot, last].find(({ id }) => id === from));
  const page = $derived<SidePage | undefined>(options.open || !pressed ? undefined : { id: pressed.id, title: pressed.title, content: inside });
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet inside()}<Stack><Lines /></Stack>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={options.open} rail={options.there} />{/snippet}
{#snippet hub()}<Rail notes={everyone} {foot} {last} news={said} onleave={(note) => (said = said.filter(({ id }) => id !== note.id))} {page} {from} onclose={() => (from = undefined)} {...options} /><Side label="Example" open={options.open} onclose={() => change('open', false)}><Rows label="Everyone" notes={everyone.map((note) => ({ ...note, open: undefined }))} /></Side>{/snippet}
{#snippet pill()}<Dock at="top">{#snippet start()}<Button icon="bell" label="Say something" onclick={say} />{/snippet}{#snippet end()}<Button bare icon="layers" label="Side" pressed={options.open} onclick={() => change('open', !options.open)} />{/snippet}</Dock>{/snippet}
<Frame {content} {blur} {hub} {pill} />
