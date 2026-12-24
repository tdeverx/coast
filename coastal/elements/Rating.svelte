<!-- Stars, by halves. Press the same again to take it back. Stands in a `Cell`, which names it. -->
<script lang="ts">
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import Icon from './Icon.svelte';
  import { useLine } from './line';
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
    onchange?: (value: number) => void;
  } = $props();
  const line = useLine(), HALF = 0.5;
  const off = $derived(disabled || !!line?.disabled || !!line?.busy);
  const answer = useAnswer(() => !off, () => value > 0);
  let element = $state<HTMLElement>(), over = $state<number>();
  $effect(() => line?.holds(() => element?.focus()));
  const shown = $derived(over ?? value);
  const put = (next: number) => { const to = Math.min(of, Math.max(0, next)); if (off || to === value) return; value = to; onchange?.(to); };
  /** The half star under a point. */
  function under(event: MouseEvent) {
    const { left, width } = element!.getBoundingClientRect(), at = (event.clientX - left) / width;
    const share = getComputedStyle(element!).direction === 'rtl' ? 1 - at : at;
    return Math.min(of, Math.max(HALF, Math.ceil((share * of) / HALF) * HALF));
  }
  const press = (event: MouseEvent) => { const next = under(event); over = undefined; put(next === value ? 0 : next); };
  function key(event: KeyboardEvent) {
    const back = getComputedStyle(element!).direction === 'rtl' ? 1 : -1, menu = !!element!.closest('[role=menu]');
    const digit = /^\d$/.test(event.key) && Number(event.key) <= of ? Number(event.key) : undefined;
    const next = digit ?? ({ ArrowLeft: value + back * HALF, ArrowRight: value - back * HALF, ...(!menu && { ArrowUp: value + HALF, ArrowDown: value - HALF }), Home: 0, End: of, Delete: 0, Backspace: 0 } as Record<string, number>)[event.key];
    if (next === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    put(next);
  }
</script>

<span class="stars" role="slider" tabindex={off ? -1 : 0} aria-label={label} aria-labelledby={label ? undefined : line?.id} aria-valuemin={0} aria-valuemax={of} aria-valuenow={value} aria-valuetext={value ? `${value} of ${of} stars` : 'Not rated'} aria-disabled={off || undefined}
  data-ink={inkOf(answer.steps, off)} bind:this={element} {@attach answer.watch} onclick={press} onkeydown={key} onpointermove={(event) => { over = off || event.pointerType === 'touch' ? undefined : under(event); }} onpointerleave={() => (over = undefined)}>
  {#each { length: of } as _, i (i)}<span class="star"><Icon name="star" /><span class="fill" data-full={shown >= i + 1 ? 'whole' : shown > i ? 'half' : undefined}><Icon name="star" on /></span></span>{/each}
</span>
{#if name}<input type="hidden" {name} {value} disabled={off} />{/if}

<style>
  .stars { display: flex; border-radius: var(--radius-round); cursor: pointer; touch-action: manipulation; pointer-events: auto; }
  .stars[aria-disabled] { cursor: default; }
  /* The gap belongs to the stars, so a finger never lands between two. */
  .star { position: relative; padding: var(--space-nest) calc(var(--space-tight) / 2); }
  .fill { position: absolute; inset: var(--space-nest) calc(var(--space-tight) / 2); width: 0; overflow: hidden; }
  .fill[data-full='half'] { width: calc(var(--size-icon) / 2); }
  .fill[data-full='whole'] { width: var(--size-icon); }
</style>
