<script module lang="ts">
  import { ferry, saltglass } from '../made-up';
  import type { About } from '../examples';
  const lines = ['Harbour', 'Lighthouse', 'Low Tide', 'Saltmarsh', 'Fathom', 'Mooring', 'Driftwood'];
  export const about: About = { screen: true, base: { label: 'Guide', long: 1440, now: 1230, says: (at: number) => `${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`, channels: lines.map((name, line) => ({ name, all: Array.from({ length: 18 }, (_, i) => { const one = (i + line) % 2 ? ferry : saltglass; return { id: `${line} ${i}`, name: one.name, line: 'Episode 3', art: one.wide, at: i * 90 - (i ? line * 10 : 0), minutes: 90 - (i ? 0 : line * 10) }; }) })) } };
</script>
<script lang="ts">
  import { Channels, Frame } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Channels label="Guide" channels={[]} long={60} says={String} onpick={() => {}} {...options} />{/snippet}
<Frame {content} />
