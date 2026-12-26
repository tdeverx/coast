<!-- What everything is made of: glass or not, tinted or not, and how much of it there is. One group for each of the two materials, and every change is there at once. -->
<script lang="ts">
  import { Cell, Cells, Picker, Segmented, Slider, Swap, Switch, plainFinish, swatchOf, type Tint } from '../../coastal';
  import type { Values } from '../settings/list.svelte';
  import { tints as presets } from '../../coastal/plain';
  import { finishOf } from './finishes';
  import { slots } from './slots';
  let { settings }: { settings: Values } = $props();
  const now = $derived(settings.now);
  const tints = Object.keys(presets).map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1), art: swatchOf(value as Tint) }));
  const ids = ['', '-tinted', '-tint', '-blur', '-opacity'], every = slots.flatMap(({ id }) => ids.map((part) => id + part));
  const list = $derived(settings.known.filter(({ id }) => every.includes(id))), changed = $derived(list.some(settings.changed));
  const back = () => { for (const { id, start } of list) settings.now[id] = start; };
</script>

{#each slots as { id, label, line, glass } (id)}
  {@const own = finishOf(now, id)}
  <Cells title={label} message={line}>
    <Cell label={`${label} material`} only><Segmented label={`${label} material`} options={[{ value: 'glass', label: `${glass} glass` }, { value: 'plain', label: 'Plain' }]} bind:value={() => own.kind, (kind) => { settings.now[id] = kind; }} /></Cell>
    <Cell icon="image" label="Tinted"><Switch bind:on={() => own.tinted, (on) => { settings.now[`${id}-tinted`] = on; }} /></Cell>
    <Swap fit="high" id={own.tinted ? 'tint' : undefined} what={own.tinted || undefined}>{#snippet children()}<Picker label="Colour" options={tints} bind:value={() => own.tint as string, (tint) => { settings.now[`${id}-tint`] = tint as string; }} />{/snippet}</Swap>
    <Swap fit="high" id={own.kind} what={own.kind}>{#snippet children(kind)}
      {#if kind === 'plain'}<Cell icon="eye" label="Blur" value={`${Math.round(own.blur)} px`}><Slider min={plainFinish.blur.least} max={plainFinish.blur.most} says={(value) => `${value} px`} bind:value={() => own.blur, (blur) => { settings.now[`${id}-blur`] = blur; }} /></Cell><Cell icon="sliders" label="Opacity" value={`${Math.round(own.opacity)}%`}><Slider min={plainFinish.opacity.least} max={plainFinish.opacity.most} says={(value) => `${value}%`} bind:value={() => own.opacity, (opacity) => { settings.now[`${id}-opacity`] = opacity; }} /></Cell>{/if}
    {/snippet}</Swap>
  </Cells>
{/each}
<Cells label="All of it"><Cell icon="retry" label="Back to glass" disabled={!changed} onclick={back} /></Cells>
