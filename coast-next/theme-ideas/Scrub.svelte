<!-- A number written among words. Pull it sideways to change it, or use the arrow keys. -->
<script lang="ts">
  import { hand, within } from './hand';
  let { value, max = 100, label, onchange }: { value: number; max?: number; label: string; onchange: (value: number) => void } = $props();
  let at = 0;
  const pull = hand(({ dx, first }) => { if (first) at = value; at = within(at + dx * (max / 160), 0, max); onchange(Math.round(at)); });
  const key = (event: KeyboardEvent) => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key]; if (by) { event.preventDefault(); onchange(within(value + by * (max / 20), 0, max)); } };
</script>

<span class="scrub" role="slider" tabindex="0" aria-label={label} aria-valuemin="0" aria-valuemax={max} aria-valuenow={value} onkeydown={key} {@attach pull}>{value}</span>

<style>
  .scrub { display: inline-block; min-width: 2ch; text-align: center; font-variant-numeric: tabular-nums; touch-action: none; cursor: ew-resize; pointer-events: auto; -webkit-user-select: none; user-select: none; border-block-end: var(--size-line) dotted currentColor; }
  .scrub:focus-visible { outline: var(--size-line) solid var(--accent); outline-offset: var(--size-line); }
</style>
