<!-- The three materials as three bars, each made of itself. A bar is its own slider: pull across it for more or less of its colour. The one last touched shows its colours and the rest of its numbers under it. -->
<script lang="ts">
  import { Segmented, Text, type Slot } from '../../coastal';
  import type { Themes } from '../materials/themes.svelte';
  import Dots from './Dots.svelte';
  import { hand, within } from './hand';
  import Made from './Made.svelte';
  import Scrub from './Scrub.svelte';
  import { extras, lights, muchOf, plain, said, slots, withMuch } from './shared';
  let { themes, part: slot = $bindable('secondary'), art }: { themes: Themes; part?: Slot; art?: string } = $props();
  const now = $derived(themes.theme[slot]);
  const pull = (of: Slot) => hand(({ x, first, dx }) => { slot = of; if (!first || Math.abs(dx) > 0) themes.set(of, withMuch(themes.theme[of], within(x, 0, 1) * 100)); });
</script>

<div class="bars" data-corner>
  {#if art}<img src={art} alt="" draggable="false" />{/if}
  {#each slots as { id, label } (id)}
    <div class="bar" role="slider" tabindex="0" aria-label="{label} tint" aria-valuemin="0" aria-valuemax="100" aria-valuenow={muchOf(themes.theme[id])} {@attach pull(id)} onkeydown={(event) => { const by = { ArrowRight: 5, ArrowLeft: -5 }[event.key]; if (by) { slot = id; themes.set(id, withMuch(themes.theme[id], within(muchOf(themes.theme[id]) + by, 0, 100))); } }}>
      <Made theme={themes.theme} part={id} fit={false} size="row" shape="pill" pressed={slot === id}><span class="says"><Text>{label}</Text><span class="mark" style:--share={muchOf(themes.theme[id]) / 100}></span><Text counts>{muchOf(themes.theme[id])}</Text></span></Made>
    </div>
  {/each}
</div>
<Dots lay="row" size="small" value={now.tint} onpick={(tint) => themes.set(slot, { tint })} />
<div class="rest">
  <Segmented label="Made of" options={[{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }]} bind:value={() => now.kind as string, (to) => themes.set(slot, { kind: to as 'glass' | 'plain' })} />
  <span class="numbers">
    {#each lights as part (part)}<span><Text role="small" quiet>{said(part)}</Text> <Scrub label={said(part)} max={extras.most} value={now[part]} onchange={(to) => themes.set(slot, { [part]: to })} /></span>{/each}
    {#if now.kind === 'plain'}<span><Text role="small" quiet>Blur</Text> <Scrub label="Blur" max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(slot, { blur })} /></span>{/if}
  </span>
</div>

<style>
  .bars { position: relative; display: grid; gap: var(--space-nest); padding: var(--space-nest); --corner: var(--radius); --side: var(--size-panel); overflow: hidden; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .bar { position: relative; touch-action: pan-y; cursor: ew-resize; pointer-events: auto; -webkit-user-select: none; user-select: none; }
  .bar :global(*) { pointer-events: none; }
  .says { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: var(--space-gap); width: 100%; }
  .mark { position: relative; height: var(--size-line); background: var(--fill-quiet); border-radius: var(--radius-round); }
  .mark::after { content: ''; position: absolute; inset-block: 0; inset-inline-start: 0; width: calc(var(--share) * 100%); background: currentColor; border-radius: var(--radius-round); }
  .rest { display: grid; gap: var(--space-gap); justify-items: start; }
  .numbers { display: flex; flex-wrap: wrap; gap: var(--space-tight) var(--space-gap); font: var(--text-body); }
</style>
