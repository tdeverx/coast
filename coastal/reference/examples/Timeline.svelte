<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { label: 'Activity' } };
</script>
<script lang="ts">
  import { Edge, Frame, Side, Timeline, type Moment } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { notes } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const now = Date.now(), hour = 3_600_000;
  const moments: Moment[] = [{ note: notes.asked, at: now - hour, waits: true }, ...Array.from({ length: 24 }, (_, i): Moment => { const note = [notes.ready, notes.saved, notes.coming][i % 3]!; return { note: { ...note, id: `${note.id} ${i}` }, at: now - (i + 1) * 5 * hour }; })];
  let looked = $state(now - 14 * hour);
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet blur()}<Edge at="right" shade />{/snippet}
{#snippet told()}<Timeline {...options} {moments} {now} bind:looked />{/snippet}
{#snippet hub()}<Side open label="Example" page={{ id: 'activity', title: 'Activity', content: told }}>{' '}</Side>{/snippet}
<Frame {content} {blur} {hub} />
