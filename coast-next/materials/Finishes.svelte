<!-- What everything is made of: glass or not, tinted or not, and how much of it there is. One group for each of the two materials, and every change is there at once. -->
<script lang="ts">
  import { Cell, Cells, Picker, Segmented, Slider, Swap, Switch, leastOpacity, plainFinish } from '../../coastal';
  import type { Values } from '../settings/list.svelte';
  import { finishOf, tintOf } from './finishes';
  import { slots } from './slots';
  let { settings }: { settings: Values } = $props();
  const now = $derived(settings.now);
  const tints = [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'colour', label: 'Colour' }];
  const ids = ['', '-tinted', '-blur', '-opacity'], every = slots.flatMap(({ id }) => ids.map((part) => id + part)).concat('material-tint');
  const list = $derived(settings.known.filter(({ id }) => every.includes(id))), changed = $derived(list.some(settings.changed));
  const back = () => { for (const { id, start } of list) settings.now[id] = start; };
</script>

{#each slots as { id, label, line, glass } (id)}
  {@const own = finishOf(now, id)}
  <Cells title={label} message={line}>
    <Cell label={`${label} material`} only><Segmented label={`${label} material`} options={[{ value: 'glass', label: `${glass} glass` }, { value: 'blur', label: 'Blur' }, { value: 'opacity', label: 'Opacity' }]} bind:value={() => own.kind, (kind) => { settings.now[id] = kind; }} /></Cell>
    <Cell icon="image" label="Tinted"><Switch bind:on={() => own.tinted, (on) => { settings.now[`${id}-tinted`] = on; }} /></Cell>
    <Swap fit="high" id={own.kind} what={own.kind}>{#snippet children(kind)}
      {#if kind === 'blur'}<Cell icon="eye" label="Blur" value={`${Math.round(own.blur)} px`}><Slider min={plainFinish.blur.least} max={plainFinish.blur.most} says={(value) => `${value} px`} bind:value={() => own.blur, (blur) => { settings.now[`${id}-blur`] = blur; }} /></Cell>{/if}
      {#if kind !== 'glass'}{@const least = leastOpacity(own)}<Cell icon="sliders" label="Opacity" value={`${Math.max(least, Math.round(own.opacity))}%`}><Slider min={least} max={plainFinish.opacity.most} says={(value) => `${value}%`} bind:value={() => Math.max(least, own.opacity), (opacity) => { settings.now[`${id}-opacity`] = opacity; }} /></Cell>{/if}
    {/snippet}</Swap>
  </Cells>
{/each}
<Swap fit="high" id={slots.some(({ id }) => now[`${id}-tinted`]) ? 'tint' : undefined} what={slots.some(({ id }) => now[`${id}-tinted`]) || undefined}>{#snippet children()}<Cells title="Tint">
  <Picker icon="sparkle" label="Tinted with" options={tints} bind:value={() => tintOf(now) as string, (tint) => { settings.now['material-tint'] = tint as string; }} />
</Cells>{/snippet}</Swap>
<Cells label="All of it"><Cell icon="retry" label="Back to glass" disabled={!changed} onclick={back} /></Cells>
