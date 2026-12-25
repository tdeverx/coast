<!-- How fast someone can play: one stream of their own, and what their home and their links get together. Empty is as the server says. -->
<script lang="ts">
  import { Cell, Cells, Field } from 'coastal';
  import { counted, type Behind, type Someone } from './access';
  import type { People } from './roster.svelte';
  let { who, people, behind, disabled }: { who: Someone; people: People; behind: Behind; disabled: boolean } = $props();
  const most = 1000, written = (value: number | null) => (value === null ? '' : String(value));
  const stream = (text: string) => { const to = counted(text, most); if (to !== undefined && to !== behind.stream) void people.speed(who, { personalBitrateMbps: to }); };
  const shared = (text: string) => { const to = counted(text, most); if (to !== undefined && to !== behind.shared) void people.speed(who, { sharedBitrateMbps: to }); };
</script>

<Cells title="Speed">
  <Cell icon="hd" label="Most for one stream" {disabled}><Field kind="number" min={1} max={most} placeholder="As the server" note={behind.stream === null ? undefined : 'Mbps'} value={written(behind.stream)} ondone={stream} /></Cell>
  <Cell icon="home" label="Home and links together" {disabled}><Field kind="number" min={1} max={most} placeholder="20" note="Mbps" value={written(behind.shared)} ondone={shared} /></Cell>
</Cells>
