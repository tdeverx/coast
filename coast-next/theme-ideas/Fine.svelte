<!-- One material's colour and numbers on one piece of glass: dots, then a line for each number. -->
<script lang="ts">
  import { Segmented, Slider, Surface, Text, type Slot } from '../../coastal';
  import type { Themes } from '../materials/themes.svelte';
  import Dots from './Dots.svelte';
  import { extras, lights, muchOf, plain, said, slots, withMuch } from './shared';
  let { themes, part: slot, material = 'glass' }: { themes: Themes; part: Slot; material?: 'glass' | 'none' } = $props();
  const now = $derived(themes.theme[slot]);
</script>

<Surface {material} size="panel">
  <div class="tray" class:bare={material === 'none'}>
    <div class="head"><Text role="title">{slots.find(({ id }) => id === slot)!.label}</Text><Text role="small" quiet>{themes.now?.name ?? 'Your own'}</Text></div>
    <Dots lay="row" size="small" value={now.tint} onpick={(tint) => themes.set(slot, { tint })} />
    <div class="line"><Text role="small" quiet>Tint</Text><Slider label="Tint" value={muchOf(now)} onchange={(to) => themes.set(slot, withMuch(now, to))} /><Text role="small" counts>{muchOf(now)}</Text></div>
    {#if now.kind === 'plain'}<div class="line"><Text role="small" quiet>Blur</Text><Slider label="Blur" max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(slot, { blur })} /><Text role="small" counts>{now.blur}</Text></div>{/if}
    {#each lights as part (part)}<div class="line"><Text role="small" quiet>{said(part)}</Text><Slider label={said(part)} max={extras.most} value={now[part]} onchange={(to) => themes.set(slot, { [part]: to })} /><Text role="small" counts>{now[part]}</Text></div>{/each}
    <Segmented label="Made of" options={[{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }]} bind:value={() => now.kind as string, (to) => themes.set(slot, { kind: to as 'glass' | 'plain' })} />
  </div>
</Surface>

<style>
  .tray { display: grid; gap: var(--space-gap); padding: var(--space-gap); width: 100%; box-sizing: border-box; justify-items: start; }
  .bare { padding: 0; }
  .head { display: flex; align-items: baseline; gap: var(--space-nest); }
  .tray > :global(.dots) { width: 100%; }
  .line { display: grid; grid-template-columns: var(--size-control) 1fr var(--size-icon-large); align-items: center; gap: var(--space-nest); width: 100%; }
</style>
