<!-- 2. Mosaic. A grid of small screens, each made of one theme. The one in use is the large one, and what is on it can be pressed: press the button, the bar or the knob and change what that is made of, right under it. -->
<script lang="ts">
  import { Segmented, Slider, Stack, Surface, Text, type Slot } from '../../../coastal';
  import type { Themes } from '../../materials/themes.svelte';
  import Dots from '../Dots.svelte';
  import { extras, lights, muchOf, pictureFor, plain, said, slots, withMuch } from '../shared';
  import Tiny from '../Tiny.svelte';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  let slot = $state<Slot>('secondary');
  const now = $derived(themes.theme[slot]), at = $derived(themes.all.findIndex(({ id }) => id === themes.now?.id));
</script>

<Stack>
  <div class="grid">
    <div class="tile large"><Tiny theme={themes.theme} art={pictureFor(Math.max(0, at)).wide} big picked={slot} onpick={(to) => (slot = to)} /></div>
    {#each themes.all as one, i (one.id)}
      {#if one.id !== themes.now?.id}<button type="button" class="tile" onclick={() => themes.pick(one)}><Tiny theme={one.theme} art={pictureFor(i).wide} /><Text role="small" lines={1}>{one.name}</Text></button>{/if}
    {/each}
  </div>
  <Surface material="glass" size="panel">
    <div class="tray">
      <div class="head"><Text role="title">{slots.find(({ id }) => id === slot)!.label}</Text><Text role="small" quiet>{themes.now?.name ?? 'Your own'}</Text></div>
      <Dots lay="row" size="small" value={now.tint} onpick={(tint) => themes.set(slot, { tint })} />
      <div class="line"><Text role="small" quiet>Tint</Text><Slider label="Tint" value={muchOf(now)} onchange={(to) => themes.set(slot, withMuch(now, to))} /><Text role="small" counts>{muchOf(now)}</Text></div>
      {#if now.kind === 'plain'}<div class="line"><Text role="small" quiet>Blur</Text><Slider label="Blur" max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(slot, { blur })} /><Text role="small" counts>{now.blur}</Text></div>{/if}
      {#each lights as part (part)}<div class="line"><Text role="small" quiet>{said(part)}</Text><Slider label={said(part)} max={extras.most} value={now[part]} onchange={(to) => themes.set(slot, { [part]: to })} /><Text role="small" counts>{now[part]}</Text></div>{/each}
      <Segmented label="Made of" options={[{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }]} bind:value={() => now.kind as string, (to) => themes.set(slot, { kind: to as 'glass' | 'plain' })} />
    </div>
  </Surface>
  <Tools {themes} />
</Stack>

<style>
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-nest); }
  .tile { display: grid; gap: var(--space-tight); padding: 0; border: 0; background: none; color: inherit; text-align: start; cursor: pointer; pointer-events: auto; min-width: 0; }
  .large { grid-column: 1 / -1; cursor: default; }
  .tray { display: grid; gap: var(--space-gap); padding: var(--space-gap); width: 100%; box-sizing: border-box; justify-items: start; }
  .head { display: flex; align-items: baseline; gap: var(--space-nest); }
  .tray > :global(.dots) { width: 100%; }
  .line { display: grid; grid-template-columns: var(--size-control) 1fr var(--size-icon-large); align-items: center; gap: var(--space-nest); width: 100%; }
</style>
