<!-- How subtitles look and when they come, as four lines. The same in every one of the ways. -->
<script lang="ts">
  import { Button, Cell, Picker, wording, type Wording } from '../../coastal';
  import { colours } from '../../src/next/settings/colours';
  import { behinds, type Demo } from './demo.svelte';
  let { demo }: { demo: Demo } = $props();
  const press = (event: MouseEvent, does: () => void) => { event.preventDefault(); does(); };
</script>

<Cell icon="uppercase" label="Size" value={`${demo.look.size}%`}>
  <Button bare size="small" icon="minus" label="Smaller" disabled={demo.look.size <= wording.least} onclick={(event) => press(event, () => demo.size(-1))} />
  <Button bare size="small" icon="plus" label="Larger" disabled={demo.look.size >= wording.most} onclick={(event) => press(event, () => demo.size(1))} />
</Cell>
<Picker icon="sparkle" label="Colour" options={colours()} bind:value={() => demo.look.tint as string, (tint) => (demo.look = { ...demo.look, tint: tint as Wording['tint'] })} />
<Picker icon="layers" label="Behind" options={behinds} bind:value={() => demo.look.on as string, (on) => (demo.look = { ...demo.look, on: on as Wording['on'] })} />
<Cell icon="clock" label="Timing" value={demo.timing}>
  <Button bare size="small" icon="minus" label="Earlier" onclick={(event) => press(event, () => demo.shift(-1))} />
  <Button bare size="small" icon="plus" label="Later" onclick={(event) => press(event, () => demo.shift(1))} />
</Cell>
