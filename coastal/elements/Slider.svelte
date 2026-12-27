<!-- How much of something. Hold it and clear glass comes up over the thumb. Pulled past an end, the line stretches along. Stands in a `Cell`, which names it. -->
<script lang="ts">
  import GlassSlider from '../materials/liquid-glass/GlassSlider.svelte';
  import { lifted } from '../materials/materials';
  import { useTheme } from '../materials/theme';
  import { useLine } from './line';
  let { value = $bindable(0), min = 0, max = 100, step = 1, marks = false, says, label, disabled = false, name, onchange, ondone }: {
    value?: number;
    min?: number;
    max?: number;
    step?: number;
    /** A dot at every step, when there are only a few. */
    marks?: boolean;
    /** How a screen reader says it, like `(v) => `${v} minutes``. Show it in the `value` of the `Cell` too. */
    says?: (value: number) => string;
    /** For a screen reader, when it does not stand in a `Cell`. */
    label?: string;
    disabled?: boolean;
    /** Sends it along with a form under this name. */
    name?: string;
    /** While it moves. */
    onchange?: (value: number) => void;
    /** Once it is let go. */
    ondone?: (value: number) => void;
  } = $props();
  const here = useTheme(), line = useLine();
  let element = $state<HTMLElement>();
  $effect(() => line?.holds(() => element?.querySelector<HTMLElement>('[role=slider]')?.focus()));
  const off = $derived(disabled || !!line?.disabled || !!line?.busy);
</script>

<span class="slider" data-fills bind:this={element}><GlassSlider {...lifted(here())} {value} {min} {max} {step} ticks={marks} getValueText={says} disabled={off} {name} aria-label={label ?? line?.label} onValueChange={(next) => { value = next; onchange?.(next); }} onValueCommit={ondone} /></span>

<style>
  .slider {
    --lg-slider-height: calc(var(--size-control) - 2 * var(--space-tight));
    --lg-slider-track-height: var(--space-tight);
    --lg-slider-thumb-height: var(--size-icon);
    --lg-slider-thumb-width: calc(var(--size-icon) + 2 * var(--space-nest));
    --lg-slider-track: var(--fill-quiet);
    --lg-slider-fill: color-mix(in srgb, var(--ink) var(--opacity-shade), transparent);
    --lg-slider-thumb: var(--ink);
    --lg-thumb-shadow: none;
    --lg-disabled-opacity: var(--opacity-off);
    display: block;
    flex: 1;
    min-width: var(--width-least);
    pointer-events: auto;
  }
  /* The dots stand under the line, as far as anything stands in what holds it. by hand: under the middle by the same as over it */
  .slider :global([data-lg-slider-ticks]) { inset-block: calc(2 * var(--space-nest)) 0; align-items: center; }
  .slider :global([data-lg-slider-ticks] > span) { width: var(--size-line); height: var(--size-line); opacity: 1; background: color-mix(in srgb, currentColor var(--opacity-rest), transparent); }
</style>
