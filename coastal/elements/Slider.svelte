<!-- How much of something. Hold it and clear glass comes up over the thumb. Pulled past an end, the line stretches along. Stands in a `Cell`, which names it. -->
<script lang="ts">
  import GlassSlider from '../materials/liquid-glass/GlassSlider.svelte';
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
  const line = useLine();
  let element = $state<HTMLElement>();
  $effect(() => line?.holds(() => element?.querySelector<HTMLElement>('[role=slider]')?.focus()));
  const off = $derived(disabled || !!line?.disabled || !!line?.busy);
</script>

<span class="slider" data-fills bind:this={element}><GlassSlider {value} {min} {max} {step} ticks={marks} getValueText={says} disabled={off} {name} aria-label={label ?? line?.label} onValueChange={(next) => { value = next; onchange?.(next); }} onValueCommit={ondone} /></span>

<style>
  .slider {
    --lg-slider-height: var(--size-control);
    --lg-slider-track-height: var(--space-tight);
    --lg-slider-thumb-height: var(--size-icon);
    --lg-slider-thumb-width: calc(var(--size-icon) + 2 * var(--space-nest));
    --lg-slider-track: var(--fill-quiet);
    --lg-slider-fill: color-mix(in srgb, var(--ink) var(--opacity-shade), transparent);
    --lg-slider-thumb: var(--ink);
    --lg-disabled-opacity: var(--opacity-off);
    display: block;
    flex: 1;
    min-width: calc(2 * var(--size-control));
    /* The line of the cell is as high as this, and no higher. */
    margin-block: calc(-1 * var(--space-tight));
    pointer-events: auto;
  }
</style>
