<!-- How subtitles look: how large, their font and colour, and what they stand on. -->
<script lang="ts">
  import { Cell, Cells, Picker, Slider, swatchOf, wording, type Tint } from '../../coastal';
  import { tints } from '../../coastal/plain';
  import type { Values } from '../settings/list.svelte';
  import { behinds, fonts, wordingOf } from './said';
  let { settings }: { settings: Values } = $props();
  const now = $derived(wordingOf(settings.now));
  const colours = Object.keys(tints).map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1), art: swatchOf(value as Tint) }));
  const put = (part: string, to: string | number) => { settings.now[`said-${part}`] = to; };
</script>

<Cells label="Subtitles" message="Subtitles that are part of the picture stay as they are.">
  <Cell icon="subtitles" label="Size" value={`${Math.round(now.size)}%`}><Slider min={wording.least} max={wording.most} says={(value) => `${value}%`} bind:value={() => now.size, (to) => put('size', to)} /></Cell>
  <Picker icon="file" label="Font" options={fonts} bind:value={() => now.face as string, (to) => put('face', to as string)} />
  <Picker label="Colour" options={colours} bind:value={() => now.tint as string, (to) => put('tint', to as string)} />
  <Picker icon="layers" label="Behind them" options={behinds} bind:value={() => now.on as string, (to) => put('on', to as string)} />
</Cells>
