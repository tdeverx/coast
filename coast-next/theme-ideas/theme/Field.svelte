<!-- 9. Field. One field over a picture: the colours run across it, and the higher up, the more of a colour. Each material is a piece lying on it. Move a piece and it takes the colour under it, as much as it is high. -->
<script lang="ts">
  import { Segmented, Stack, Text, type Slot } from '../../../coastal';
  import type { Themes } from '../../materials/themes.svelte';
  import { hand, within } from '../hand';
  import Made from '../Made.svelte';
  import Scrub from '../Scrub.svelte';
  import { colourOf, extras, lights, muchOf, pictureFor, plain, said, slots, tintNames, withMuch, type Theme } from '../shared';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  let slot = $state<Slot>('secondary');
  const now = $derived(themes.theme[slot]), at = $derived(Math.max(0, themes.all.findIndex(({ id }) => id === themes.now?.id)));
  const many = tintNames.length, letters: Record<Slot, string> = { primary: '1', secondary: '2', controls: '3' };
  const place = (theme: Theme, id: Slot) => ({ x: (tintNames.indexOf(theme[id].tint) + 0.5) / many, y: 1 - muchOf(theme[id]) / 100 });
  // by hand: a piece is taken when the finger lands within a sixth of the field from it, else the one last moved goes there.
  const move = hand(({ x, y, first }) => {
    if (first) { const near = slots.map(({ id }) => ({ id, far: Math.hypot(place(themes.theme, id).x - x, (place(themes.theme, id).y - y) * 0.75) })).sort((a, b) => a.far - b.far)[0]!; if (near.far < 1 / 6) slot = near.id; }
    themes.set(slot, { tint: tintNames[within(Math.floor(x * many), 0, many - 1)]!, ...withMuch(themes.theme[slot], (1 - within(y, 0, 1)) * 100) });
  });
</script>

<Stack>
  <div class="field" data-corner {@attach move}>
    <img src={pictureFor(at).wide} alt="" draggable="false" />
    <div class="colours">{#each tintNames as tint (tint)}<span style:--colour={colourOf(tint)}></span>{/each}</div>
    {#each slots as { id, label } (id)}
      {@const spot = place(themes.theme, id)}
      <div class="piece" style:--x={spot.x} style:--y={spot.y}><Made theme={themes.theme} part={id} shape="circle" label={label} pressed={slot === id}><Text>{letters[id]}</Text></Made></div>
    {/each}
  </div>
  <div class="key">{#each slots as { id, label } (id)}<button type="button" aria-pressed={slot === id} onclick={() => (slot = id)}><Text role="small" quiet={slot !== id}>{letters[id]} {label}</Text></button>{/each}</div>
  <div class="rest">
    <Segmented label="Made of" options={[{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }]} bind:value={() => now.kind as string, (to) => themes.set(slot, { kind: to as 'glass' | 'plain' })} />
    <span class="numbers">
      {#each lights as light (light)}<span><Text role="small" quiet>{said(light)}</Text> <Scrub label={said(light)} max={extras.most} value={now[light]} onchange={(to) => themes.set(slot, { [light]: to })} /></span>{/each}
      {#if now.kind === 'plain'}<span><Text role="small" quiet>Blur</Text> <Scrub label="Blur" max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(slot, { blur })} /></span>{/if}
    </span>
  </div>
  <div class="all">
    {#each themes.all as one (one.id)}
      <button type="button" aria-pressed={one.id === themes.now?.id} onclick={() => themes.pick(one)}>
        <svg viewBox="0 0 44 33" aria-hidden="true">{#each slots as { id } (id)}{@const spot = place(one.theme, id)}<circle cx={4 + spot.x * 36} cy={4 + spot.y * 25} r={id === 'secondary' ? 4 : 2.5} fill={one.theme[id].tint === 'dark' ? 'none' : colourOf(one.theme[id].tint)} />{/each}</svg>
        <Text role="small" lines={1} quiet={one.id !== themes.now?.id}>{one.name}</Text>
      </button>
    {/each}
  </div>
  <Tools {themes} />
</Stack>

<style>
  .field { position: relative; aspect-ratio: var(--shape-square); --corner: var(--radius); --side: var(--size-panel); overflow: hidden; touch-action: none; cursor: crosshair; pointer-events: auto; -webkit-user-select: none; user-select: none; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .colours { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(11, 1fr); }
  .colours span { background: linear-gradient(to top, transparent, var(--colour)); }
  .piece { position: absolute; left: calc(var(--x) * 100%); top: calc(var(--y) * (100% - var(--size-control)) + var(--size-control) / 2); margin: calc(var(--size-control) / -2); pointer-events: none; }
  .piece :global(*) { pointer-events: none; }
  .key { display: flex; justify-content: space-between; }
  button { display: grid; justify-items: center; gap: var(--space-tight); padding: 0; border: 0; background: none; color: inherit; cursor: pointer; pointer-events: auto; min-width: 0; }
  .rest { display: grid; gap: var(--space-gap); justify-items: start; }
  .numbers { display: flex; flex-wrap: wrap; gap: var(--space-tight) var(--space-gap); font: var(--text-body); }
  .all { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-gap) var(--space-nest); }
  .all svg { width: 100%; background: var(--fill-quiet); border-radius: var(--space-nest); }
  .all circle { stroke: var(--ink); stroke-width: 0.5; }
  .all button[aria-pressed='true'] svg { outline: var(--size-line) solid var(--ink); }
</style>
