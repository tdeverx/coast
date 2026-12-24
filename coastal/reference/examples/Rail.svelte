<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { label: 'Example', there: true } };
</script>
<script lang="ts">
  import { Bar, Button, Edge, Frame, Rail, Rows, Side, type NoteContent } from '../../index';
  import { notes, people } from '../made-up';
  import Behind from '../parts/Behind.svelte';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const open = () => change('open', true);
  const everyone: NoteContent[] = people.map(({ id, name, line, face }) => ({ id, title: name, line, faces: [{ name, art: face }], open }));
  const top: NoteContent[] = [{ id: 'news', title: 'Activity', icon: 'bell', news: 2, open }, { ...notes.coming, open }];
  const foot: NoteContent[] = [{ id: 'settings', title: 'Settings', icon: 'settings', open }];
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={options.open} rail={options.there} />{/snippet}
{#snippet hub()}<Rail {top} notes={everyone} {foot} {...options} /><Side label="Example" open={options.open} onclose={() => change('open', false)}><Rows label="Everyone" notes={everyone} /></Side>{/snippet}
{#snippet pill()}<Bar>{#snippet end()}<Button icon="layers" label="Side" pressed={options.open} onclick={() => change('open', !options.open)} />{/snippet}</Bar>{/snippet}
<Frame {content} {blur} {hub} {pill} />
