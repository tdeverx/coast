<!-- 3. Rings. A theme is three rings round a picture: the outer one is the secondary material, the middle one the primary, the inner one the controls. How far a ring is closed is how much colour it has: pull it round. The colours stand in a circle outside. -->
<script lang="ts">
  import { Segmented, Stack, Text, type Slot } from '../../../coastal';
  import type { Themes } from '../../materials/themes.svelte';
  import Dots from '../Dots.svelte';
  import { hand } from '../hand';
  import Knob from '../Knob.svelte';
  import Made from '../Made.svelte';
  import { colourOf, extras, lights, muchOf, pictureFor, plain, said, slots, withMuch, type Theme } from '../shared';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  // by hand: where each ring runs, in hundredths of the picture it is drawn in.
  const rings: { slot: Slot; r: number }[] = [{ slot: 'secondary', r: 44 }, { slot: 'primary', r: 33 }, { slot: 'controls', r: 22 }];
  let slot = $state<Slot>('secondary'), last = 0;
  const now = $derived(themes.theme[slot]), at = $derived(Math.max(0, themes.all.findIndex(({ id }) => id === themes.now?.id)));
  const turn = hand(({ x, y, first }) => {
    const dx = x - 0.5, dy = y - 0.5, far = Math.hypot(dx, dy) * 100;
    if (first) { slot = rings.reduce((best, ring) => (Math.abs(ring.r - far) < Math.abs(best.r - far) ? ring : best)).slot; last = muchOf(themes.theme[slot]); }
    let much = ((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * 100;
    // Past the top it stays full or empty, and does not start over.
    if (!first && Math.abs(much - last) > 50) much = last > 50 ? 100 : 0;
    last = much;
    themes.set(slot, withMuch(themes.theme[slot], much));
  });
</script>

{#snippet emblem(theme: Theme, picked?: Slot)}
  <svg viewBox="0 0 100 100" aria-hidden="true">
    {#each rings as { slot: of, r } (of)}
      <circle class="rail" cx="50" cy="50" {r} pathLength="100" class:picked={picked === of} />
      <circle class="fill" cx="50" cy="50" {r} pathLength="100" stroke={colourOf(theme[of].tint)} stroke-dasharray="{Math.max(1, muchOf(theme[of]))} 100" class:plain={theme[of].kind === 'plain'} />
    {/each}
  </svg>
{/snippet}

<Stack>
  <div class="dial">
    <Dots lay="ring" size="small" value={now.tint} onpick={(tint) => themes.set(slot, { tint })} />
    <div class="rings" {@attach turn}>
      {@render emblem(themes.theme, slot)}
      <div class="eye"><img src={pictureFor(at).tall} alt="" draggable="false" /><Made theme={themes.theme} part={slot} shape="circle"><Text role="small" counts>{muchOf(now)}</Text></Made></div>
    </div>
  </div>
  <div class="named"><Text role="title">{themes.now?.name ?? 'Your own'}</Text><Segmented label="Ring" options={rings.map(({ slot: value }) => ({ value, label: slots.find(({ id }) => id === value)!.label }))} bind:value={() => slot, (to) => (slot = to as Slot)} /></div>
  <div class="knobs">
    {#each lights as part (part)}<Knob label={said(part)} max={extras.most} value={now[part]} onchange={(to) => themes.set(slot, { [part]: to })} />{/each}
    {#if now.kind === 'plain'}<Knob label="Blur" max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(slot, { blur })} />{/if}
    <Segmented label="Made of" options={[{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }]} bind:value={() => now.kind as string, (to) => themes.set(slot, { kind: to as 'glass' | 'plain' })} />
  </div>
  <div class="all">
    {#each themes.all as one (one.id)}<button type="button" aria-pressed={one.id === themes.now?.id} onclick={() => themes.pick(one)}>{@render emblem(one.theme)}<Text role="small" lines={1} quiet={one.id !== themes.now?.id}>{one.name}</Text></button>{/each}
  </div>
  <Tools {themes} />
</Stack>

<style>
  .dial { position: relative; container-type: inline-size; aspect-ratio: var(--shape-square); display: grid; place-items: center; --far: 45cqw; }
  .rings { position: relative; width: 72%; aspect-ratio: var(--shape-square); touch-action: none; cursor: grab; pointer-events: auto; border-radius: var(--radius-round); }
  svg { display: block; width: 100%; rotate: -90deg; }
  circle { fill: none; stroke-width: 7; stroke-linecap: round; }
  .rail { stroke: var(--fill-quiet); }
  .rail.picked { stroke: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); }
  .fill.plain { stroke-linecap: butt; }
  .eye { position: absolute; inset: 34%; border-radius: var(--radius-round); overflow: hidden; display: grid; place-items: center; }
  .eye img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .named { display: grid; justify-items: center; gap: var(--space-nest); }
  .knobs { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: var(--space-gap); }
  .all { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-gap) var(--space-nest); }
  .all button { display: grid; justify-items: center; gap: var(--space-tight); padding: 0; border: 0; background: none; color: inherit; cursor: pointer; pointer-events: auto; min-width: 0; }
  .all svg { width: calc(var(--size-control) + var(--space-gap)); }
  .all circle { stroke-width: 9; }
</style>
