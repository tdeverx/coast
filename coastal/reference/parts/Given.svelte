<!-- Every option of one piece, to read: what it does, what it takes and what it is without it. In the same groups as beside it. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../index';
  import type { Entry, Knob } from '../read';
  import { groupsOf, signOf } from '../state.svelte';
  let { entry }: { entry: Entry } = $props();
  const takes = ({ takes, values, type }: Knob) => (takes === 'choice' ? values.map((value) => (value === true ? 'on' : value === false ? 'off' : value)).join(', ') : takes === 'made' ? type.replaceAll(' | ', ', ') : undefined);
  const start = ({ required, start, takes }: Knob) => (required ? 'Needed' : takes === 'made' || takes === 'switch' ? (start ? 'On' : undefined) : start === undefined || start === '' ? undefined : String(start));
</script>

<Stack across="columns">
  {#each groupsOf(entry) as { title, all } (title)}
    <Cells {title}>{#each all as knob (knob.name)}<Cell icon={signOf(knob)} label={knob.name} long line={[knob.note.replaceAll('`', ''), takes(knob)].filter(Boolean).join(' ')} value={start(knob)} />{/each}</Cells>
  {/each}
</Stack>
