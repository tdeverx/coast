<!-- A number as a ring that fills. Pull up or down on it, or use the arrow keys. -->
<script lang="ts">
  import { Text } from '../../coastal';
  import { hand, within } from './hand';
  let { value, max = 100, label, colour, onchange }: { value: number; max?: number; label: string; colour?: string; onchange: (value: number) => void } = $props();
  let at = 0;
  const pull = hand(({ dy, first }) => { if (first) at = value; at = within(at - dy * (max / 120), 0, max); onchange(Math.round(at)); });
  const key = (event: KeyboardEvent) => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key]; if (by) { event.preventDefault(); onchange(within(value + by * (max / 20), 0, max)); } };
</script>

<div class="knob" role="slider" tabindex="0" aria-label={label} aria-valuemin="0" aria-valuemax={max} aria-valuenow={value} onkeydown={key} {@attach pull}>
  <svg viewBox="0 0 44 44" aria-hidden="true" style:--colour={colour}><circle class="rail" cx="22" cy="22" r="18" pathLength="100" /><circle class="fill" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="{(value / max) * 100} 100" /></svg>
  <span class="says"><Text role="small" counts>{value}</Text></span>
  <Text role="small" quiet>{label}</Text>
</div>

<style>
  .knob { position: relative; display: grid; justify-items: center; gap: var(--space-tight); touch-action: none; cursor: ns-resize; pointer-events: auto; -webkit-user-select: none; user-select: none; border-radius: var(--radius); }
  .knob:focus-visible { outline: var(--size-line) solid var(--accent); outline-offset: var(--space-tight); }
  svg { width: calc(var(--size-control) + var(--space-nest)); height: calc(var(--size-control) + var(--space-nest)); rotate: -90deg; }
  circle { fill: none; stroke-width: 4; stroke-linecap: round; }
  .rail { stroke: var(--fill-quiet); }
  .fill { stroke: var(--colour, var(--ink)); }
  .says { position: absolute; top: 0; height: calc(var(--size-control) + var(--space-nest)); display: grid; place-items: center; }
</style>
