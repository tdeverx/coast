<!-- One number of a material, drawn in one of four ways. All of them are dragged, and take the arrow keys. -->
<script lang="ts">
  import { Icon, Text, type IconName } from '../../coastal';
  let { as, label, icon, value, least, most, unit = '%', onchange }: { as: 'fader' | 'bar' | 'number' | 'dial'; label: string; icon: IconName; value: number; least: number; most: number; unit?: string; onchange: (to: number) => void } = $props();
  const share = $derived((value - least) / (most - least)), ARC = 0.75;
  let held: { x: number; y: number; value: number } | undefined;
  const put = (to: number) => { const next = Math.round(Math.min(most, Math.max(least, to))); if (next !== value) onchange(next); };
  function move(event: PointerEvent) {
    if (!held) return;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (as === 'fader') put(least + (1 - (event.clientY - box.top) / box.height) * (most - least));
    else if (as === 'bar') put(least + ((event.clientX - box.left) / box.width) * (most - least));
    else put(held.value + ((event.clientX - held.x - (event.clientY - held.y)) / 200) * (most - least));
  }
  const down = (event: PointerEvent) => { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); held = { x: event.clientX, y: event.clientY, value }; if (as === 'fader' || as === 'bar') move(event); };
  function key(event: KeyboardEvent) {
    const by = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[event.key];
    if (by) { event.preventDefault(); put(value + by); }
  }
</script>

<div class={['much', as]}>
  <div class="hand" data-corner role="slider" tabindex="0" aria-label={label} aria-valuemin={least} aria-valuemax={most} aria-valuenow={value} aria-valuetext={`${value}${unit}`} style:--share={share}
    onpointerdown={down} onpointermove={move} onpointerup={() => (held = undefined)} onpointercancel={() => (held = undefined)} onkeydown={key}>
    {#if as === 'dial'}<svg viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="40" pathLength="1" stroke-dasharray={`${ARC} 1`} /><circle class="done" cx="44" cy="44" r="40" pathLength="1" stroke-dasharray={`${share * ARC} 1`} /></svg><Text counts>{value}</Text>
    {:else if as === 'number'}<span class="huge">{value}</span><span class="line"></span>
    {:else}<span class="full"></span>{#if as === 'bar'}<span class="says"><Icon name={icon} /><span class="grow"><Text>{label}</Text></span><Text counts>{value}{unit}</Text></span>{:else}<span class="top" class:over={share > 0.85}><Text role="small" counts>{value}</Text></span><span class="foot" class:over={share > 0.2}><Icon name={icon} /></span>{/if}{/if}
  </div>
  {#if as !== 'bar'}<Text role="small" quiet>{label}</Text>{/if}
</div>

<style>
  .much { display: grid; justify-items: center; gap: var(--space-nest); }
  .hand { --share: 0; --corner: var(--radius); --side: var(--size-control); position: relative; overflow: hidden; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; color: var(--ink); }
  .hand:active { cursor: grabbing; }
  .full { position: absolute; background: var(--ink); }
  .bar { width: 100%; }
  .bar .hand { width: 100%; height: var(--height-row); background: var(--fill-quiet); }
  .bar .full { inset: 0 auto 0 0; width: calc(100% * var(--share)); opacity: var(--opacity-shimmer); }
  .says { position: relative; display: flex; align-items: center; gap: var(--space-nest); height: 100%; padding-inline: var(--space-gap); }
  .grow { flex: 1; }
  .fader .hand { width: var(--height-row); height: calc(1.25 * var(--size-dial)); background: var(--fill-quiet); }
  .fader .full { inset: auto 0 0; height: calc(100% * var(--share)); opacity: var(--opacity-rest); }
  .top, .foot { position: absolute; inset-inline: 0; display: grid; justify-items: center; }
  .top { top: var(--space-gap); }
  .foot { bottom: var(--space-gap); }
  .over { color: var(--canvas); }
  .number { justify-items: stretch; }
  .number .hand { width: 100%; overflow: visible; display: grid; gap: var(--space-nest); }
  .huge { font: var(--text-title); font-size: 30px; line-height: 1; letter-spacing: var(--tracking-tight); font-variant-numeric: tabular-nums; }
  .line { height: var(--space-tight); border-radius: var(--radius-round); background: linear-gradient(to right, var(--ink) calc(100% * var(--share)), var(--fill-quiet) 0); }
  .dial .hand { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; overflow: visible; }
  svg { position: absolute; inset: 0; fill: none; stroke: var(--fill-quiet); stroke-width: 6; stroke-linecap: round; rotate: 135deg; }
  .done { stroke: var(--ink); }
</style>
