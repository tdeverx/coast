<!-- One material's colour and numbers as dots and round knobs. -->
<script lang="ts">
  import { Segmented, type Slot } from '../../coastal';
  import type { Themes } from '../materials/themes.svelte';
  import Dots from './Dots.svelte';
  import Knob from './Knob.svelte';
  import { colourOf, extras, lights, muchOf, plain, said, withMuch } from './shared';
  let { themes, part }: { themes: Themes; part: Slot } = $props();
  const now = $derived(themes.theme[part]);
</script>

<div class="knobs">
  <Knob label="Tint" colour={now.tint === 'dark' ? undefined : colourOf(now.tint)} value={muchOf(now)} onchange={(to) => themes.set(part, withMuch(now, to))} />
  {#each lights as light (light)}<Knob label={said(light)} max={extras.most} value={now[light]} onchange={(to) => themes.set(part, { [light]: to })} />{/each}
  {#if now.kind === 'plain'}<Knob label="Blur" max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(part, { blur })} />{/if}
</div>
<Dots lay="row" size="small" value={now.tint} onpick={(tint) => themes.set(part, { tint })} />
<div class="made"><Segmented label="Made of" options={[{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }]} bind:value={() => now.kind as string, (to) => themes.set(part, { kind: to as 'glass' | 'plain' })} /></div>

<style>
  .knobs { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--space-gap) var(--space-nest); }
  .made { display: flex; justify-content: center; }
</style>
