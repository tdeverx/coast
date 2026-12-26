<!-- 4. Four pictures. The same line on four pictures at once, the hardest there are: nearly white, busy, bright and dark. So what is picked reads on all of them. The size is a knob where the four meet. -->
<script lang="ts">
  import { Segmented, Stack, Text } from '../../../coastal';
  import { grounds } from '../../materials/grounds';
  import type { Values } from '../../settings/list.svelte';
  import Dots from '../Dots.svelte';
  import Knob from '../Knob.svelte';
  import { behinds, fonts, lookOf, put, spoken, wording } from '../said';
  import Still from '../Still.svelte';
  let { settings }: { settings: Values } = $props();
  const look = $derived(lookOf(settings));
</script>

<Stack>
  <div class="four">
    {#each grounds as { value, art } (value)}<Still {look} {art} words={spoken[2]!} shape="square" scale={0.4} />{/each}
    <div class="hub"><Knob label="Size" max={wording.most} value={look.size} onchange={(size) => put(settings, { size: Math.max(wording.least, size) })} /></div>
  </div>
  <Dots lay="row" size="small" value={look.tint} onpick={(tint) => put(settings, { tint })} />
  <Segmented label="Font" options={fonts.map(({ value, label, proposed }) => ({ value, label: proposed ? `${label} (proposed)` : label }))} bind:value={() => look.face as string, (face) => put(settings, { face: face as typeof look.face })} />
  <Segmented label="Behind them" options={behinds.map(({ value, label }) => ({ value, label: label.replace(' material', '') }))} bind:value={() => look.on as string, (on) => put(settings, { on: on as typeof look.on })} />
  <Text role="small" quiet>Subtitles that are part of the picture stay as they are.</Text>
</Stack>

<style>
  .four { position: relative; display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-tight); }
  .hub { position: absolute; left: 50%; top: 50%; translate: -50% -50%; padding: var(--space-nest) var(--space-nest) var(--space-tight); border-radius: var(--radius); background: var(--canvas); }
</style>
