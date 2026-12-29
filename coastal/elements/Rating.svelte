<!-- Stars, by halves. Press the same again to take it back. Stands in a `Cell`, which names it. -->
<script lang="ts">
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import Icon from './Icon.svelte';
  import { useLine } from './line';
  // by hand: five stars
  let { value = $bindable(0), of = 5, label, disabled = false, name, onchange }: {
    /** 0 is not rated. */
    value?: number;
    /** How many stars there are. */
    of?: number;
    /** For a screen reader, when it does not stand in a `Cell`. */
    label?: string;
    disabled?: boolean;
    /** Sends it along with a form under this name. */
    name?: string;
    /** Return false if it was not kept, or something is asked first. Then the stars are what they were. */
    onchange?: (value: number) => unknown;
  } = $props();
  const line = useLine(), HALF = 0.5;
  const off = $derived(disabled || !!line?.disabled || !!line?.busy);
  const answer = useAnswer(() => !off, () => value > 0);
  let element = $state<HTMLElement>(), over = $state<number>(), settled = $state<number>();
  $effect(() => line?.holds(() => element?.focus()));
  const shown = $derived(over ?? value);
  /** What was given is gold. While you point it is only tried on, so it is ink, and red where a press takes it back. */
  const tone = $derived(over === undefined ? 'warning' as const : over === value ? 'danger' as const : undefined);
  /** Once it is rated the empty ones step back, until someone is on it. */
  const aside = $derived(value > 0 && over === undefined && answer.steps < 2);
  /** Follows the pointer, but not before it has left what it just pressed. */
  function point(event: PointerEvent) {
    const at = off || event.pointerType === 'touch' ? undefined : under(event);
    if (at === settled) return;
    settled = undefined;
    over = at;
  }
  const put = (next: number) => { const to = Math.min(of, Math.max(0, next)); if (off || to === value) return; const was = value; value = to; void Promise.resolve(onchange?.(to)).then((kept) => { if (kept === false && value === to) value = was; }); };
  /** The half star under a point. */
  function under(event: MouseEvent) {
    const { left, width } = element!.getBoundingClientRect(), at = (event.clientX - left) / width;
    const share = getComputedStyle(element!).direction === 'rtl' ? 1 - at : at;
    return Math.min(of, Math.max(HALF, Math.ceil((share * of) / HALF) * HALF));
  }
  const press = (event: MouseEvent) => { const next = under(event); over = undefined; settled = next; put(next === value ? 0 : next); };
  function key(event: KeyboardEvent) {
    const back = getComputedStyle(element!).direction === 'rtl' ? 1 : -1, menu = !!element!.closest('[role=menu]');
    const digit = /^\d$/.test(event.key) && Number(event.key) <= of ? Number(event.key) : undefined;
    const next = digit ?? ({ ArrowLeft: value + back * HALF, ArrowRight: value - back * HALF, ...(!menu && { ArrowUp: value + HALF, ArrowDown: value - HALF }), Home: 0, End: of, Delete: 0, Backspace: 0 } as Record<string, number>)[event.key];
    if (next === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    put(next);
  }
</script>

<span class="stars" class:alone={line?.alone} role="slider" tabindex={off ? -1 : 0} aria-label={label} aria-labelledby={label ? undefined : line?.id} aria-valuemin={0} aria-valuemax={of} aria-valuenow={value} aria-valuetext={value ? `${value} of ${of} stars` : 'Not rated'} aria-disabled={off || undefined}
  data-ink={inkOf(answer.steps, off)} bind:this={element} {@attach answer.watch} onclick={press} onkeydown={key} onpointermove={point} onpointerleave={() => (over = settled = undefined)}>
  {#each { length: of } as _, i (i)}{@const full = shown >= i + 1 ? 'whole' : shown > i ? 'half' : undefined}<span class="star" data-full={full}><span class="line" data-ink={inkOf(answer.steps, off || aside)}><Icon name="star" /></span><span class="fill"><Icon name="star" on {tone} /></span></span>{/each}
</span>
{#if name}<input type="hidden" {name} {value} disabled={off} />{/if}

<style>
  .stars { --above: var(--space-nest); display: flex; border-radius: var(--radius-round); cursor: pointer; touch-action: manipulation; pointer-events: auto; }
  .stars:not(.alone) { gap: var(--space-tight); }
  /* With the line to itself each star has the same share of it, a whole control high. */
  .stars.alone { --above: calc((var(--size-control) - var(--size-icon)) / 2); display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); justify-items: center; width: 100%; }
  .stars[aria-disabled] { cursor: default; }
  .star { position: relative; padding-block: var(--above); }
  .fill { position: absolute; inset: var(--above) 0; width: 0; overflow: hidden; }
  /* Every point is painted by one of the two, so where it is let through the other does not show. */
  .line { display: block; }
  [data-full='half'] > .fill { width: calc(var(--size-icon) / 2); }
  [data-full='half'] > .line { clip-path: inset(0 0 0 calc(var(--size-icon) / 2)); }
  [data-full='whole'] > .fill { width: var(--size-icon); }
  [data-full='whole'] > .line { visibility: hidden; }
</style>
