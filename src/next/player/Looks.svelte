<!-- How subtitles look: how large they are, their colour and what they stand on. The same lines beside what plays and in the settings, and kept for this device. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Cell, Cells, Picker, type Wording } from 'coastal';
  import { wording } from 'coastal/plain';
  import { colours } from '../settings/colours';
  import { behinds, sized } from './said';
  let { look = $bindable(), children }: { look: Wording; /** What else there is to set, on lines after these. */ children?: Snippet } = $props();
</script>

<Cells title="Look">
  <Cell icon="uppercase" label="Size" value={`${look.size}%`} onreset={look.size !== wording.start ? () => (look = { ...look, size: wording.start }) : undefined}>
    <Button bare size="small" icon="minus" label="Smaller" disabled={look.size <= wording.least} onclick={() => (look = sized(look, -1))} />
    <Button bare size="small" icon="plus" label="Larger" disabled={look.size >= wording.most} onclick={() => (look = sized(look, 1))} />
  </Cell>
  <Picker icon="sparkle" label="Colour" options={colours()} bind:value={() => look.tint as string, (tint) => (look = { ...look, tint: tint as Wording['tint'] })} />
  <Picker icon="layers" label="Behind" options={behinds} bind:value={() => look.on as string, (on) => (look = { ...look, on: on as Wording['on'] })} />
  {@render children?.()}
</Cells>
