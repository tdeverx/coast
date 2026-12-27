<!--
  One of a few, side by side, on one piece of glass. A press sends clear glass over to it, a hand on the chosen one takes it along, and it colours what it passes over.
  When there are more than fit the clear glass stands still in the middle and they flow under it, round without an end. The one that lands there is chosen.
-->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import { useJelly } from '../materials/jelly.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { throws, waits } from '../tokens/hands';
  import Button from './Button.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Text from './Text.svelte';
  type Choice = { value: string; label: string; icon?: IconName; disabled?: boolean; href?: string; tone?: 'success' | 'warning' | 'info' | 'danger' };
  let { label, options, value = $bindable(), arrows = false, large = false, item, onchange }: {
    /** For a screen reader. */
    label: string;
    /** With `href` they are links, and the whole is a way to get round the app. With a `tone` it is in that colour while it is chosen. */
    options: Choice[];
    value: string;
    /** A button at either end, for the one before and the one after. */
    arrows?: boolean;
    /** Two controls high, for the one thing a screen is about. Made for pictures: with `item` each choice hugs the round picture in it. */
    large?: boolean;
    /** Draws a choice in its own way. Words, icons and small pictures, nothing that can be pressed. */
    item?: Snippet<[option: Choice]>;
    /** Hears which, and whether that was back (-1) or on (1). */
    onchange?: (value: string, direction: -1 | 1) => void;
  } = $props();
  const id = $props.id(), { scroll } = useMotion(), link = useLink();
  let track = $state<HTMLElement>(), view = $state<HTMLElement>();
  const at = $derived(options.findIndex((option) => option.value === value));
  const leads = $derived(options.some(({ href }) => href));
  /** Going round, the whole list stands there three times. The middle one is the real one, the others only fill the view. */
  let turn = $state(0);
  const list = (node: HTMLElement) => [...node.querySelectorAll<HTMLElement>('[data-lg-segment]')];
  const jelly = useJelly({ pictures: untrack(() => large), track: () => track, view: () => view, lists: () => copies, colours: () => slots.map(({ option }) => (option.tone ? `var(--${option.tone})` : undefined)), choices: list, at: () => (at < 0 ? -1 : turn * options.length + at), pick: (index) => pick(index % options.length, undefined, Math.floor(index / options.length)),
    flow: { by: (px) => { if (!view) return; view.scrollLeft += px; link.moved([view]); wrap(); jelly.place(false); }, land } });
  // by hand: one before it, one after it
  const copies = $derived(jelly.scrolls && options.length > 1 ? 3 : 1);
  const slots = $derived(Array.from({ length: copies }, (_, copy) => options.map((option, index) => ({ option, index, copy, real: copy === (copies - 1) / 2 }))).flat());

  let mine = false, stop = () => {}, gliding = false, rest: ReturnType<typeof setTimeout> | undefined;
  /** Where the row was last seen, whether a hand moved it since it landed, and whether a finger is still on it. */
  let left = 0, touched = false, finger = false;
  /** What was chosen last, as far as this knows. */
  let known: string | undefined;
  /** `to`: which of the copies of it is meant, when they go round. */
  function pick(index: number, direction: -1 | 1 = index < at ? -1 : 1, to = turn, speed?: number) {
    const next = options[index];
    if (!next || next.disabled) return;
    if (next.value !== value) {
      turn = Math.min(copies - 1, Math.max(0, to));
      known = value = next.value;
      onchange?.(next.value, direction);
      // A link goes where it goes by being pressed.
      if (next.href && !mine) { mine = true; track && list(track)[index]?.click(); mine = false; }
    } else if (jelly.scrolls) turn = to;
    void tick().then(() => show(speed));
  }
  /** One on or back, past what cannot be chosen and round the end. */
  function go(direction: -1 | 1) {
    for (let hop = 1; hop <= options.length; hop += 1) {
      const raw = (at < 0 ? (direction > 0 ? -1 : options.length) : at) + hop * direction, index = ((raw % options.length) + options.length) % options.length;
      if (!options[index].disabled) { pick(index, direction, turn + Math.floor(raw / options.length)); return index; }
    }
  }

  /** How far something is from the middle of the view, in px of the row. */
  function away(node: HTMLElement) {
    const to = node.getBoundingClientRect(), box = view!.getBoundingClientRect();
    return (to.x + to.width / 2 - box.x - box.width / 2) / (box.width / view!.offsetWidth || 1);
  }
  /** Brings the chosen one to the middle, with the others gliding along. */
  function show(speed?: number) {
    const node = track && list(track)[turn * options.length + at];
    if (!view || !node || !jelly.scrolls) return;
    const by = away(node);
    stop(); clearTimeout(rest);
    gliding = true; touched = false;
    if (Math.abs(by) > 1) jelly.flows(true);
    stop = scroll(view, by, () => { gliding = false; wrap(); follow(); jelly.place(); jelly.flows(false); }, speed);
  }
  /** Nobody holds it any more. What is nearest to where it would come to rest is chosen, and goes on to the middle. */
  function land(speed = 0) {
    if (!view || !track || !jelly.scrolls) return;
    if (!touched && !speed) return show();
    const far = speed * throws.row;
    let best = -1, least = Infinity;
    list(track).forEach((node, i) => { const off = Math.abs(away(node) - far); if (off < least && !options[i % options.length]!.disabled) { best = i; least = off; } });
    if (best >= 0) pick(best % options.length, undefined, Math.floor(best / options.length), speed);
  }
  /** Back to the middle list, which stands there just the same, so nobody sees it. */
  function wrap() {
    if (!view || !track) return;
    if (copies > 2) {
      const all = list(track), scale = view.getBoundingClientRect().width / view.offsetWidth || 1, far = (all[options.length].getBoundingClientRect().x - all[0].getBoundingClientRect().x) / scale;
      const box = view.getBoundingClientRect(), middle = box.x + box.width / 2, first = all[options.length].getBoundingClientRect(), last = all[2 * options.length - 1].getBoundingClientRect();
      const low = Math.min(first.left, last.left), high = Math.max(first.right, last.right), by = middle < low ? -Math.abs(far) : middle >= high ? Math.abs(far) : 0;
      if (by) { view.scrollLeft -= by; turn = Math.min(2, Math.max(0, turn - Math.sign(by * far))); jelly.place(); }
    }
    left = view.scrollLeft;
  }
  /** Which copy of the chosen one is nearest to the middle of the view. */
  function follow() {
    // by hand: the same three
    if (!view || !track || at < 0 || copies < 3) return;
    const all = list(track), box = view.getBoundingClientRect(), off = (copy: number) => { const one = all[copy * options.length + at].getBoundingClientRect(); return Math.abs(one.x + one.width / 2 - box.x - box.width / 2); };
    const best = [0, 1, 2].reduce((a, b) => (off(b) < off(a) ? b : a));
    if (best !== turn) { turn = best; jelly.place(); }
  }
  function scrolled() {
    if (!view || Math.abs(view.scrollLeft - left) < 0.5) return;
    left = view.scrollLeft;
    if (gliding || !jelly.scrolls) return;
    jelly.flows(true);
    follow();
    rests();
  }
  /** A finger that lets go leaves it rolling, so it lands once it is still. */
  function rests() { clearTimeout(rest); if (!finger) rest = setTimeout(land, waits.pauses); }
  // Someone else's hand on it goes before our glide.
  const taken = () => { stop(); clearTimeout(rest); gliding = false; touched = true; };
  const lifts = () => { finger = false; if (touched) rests(); };
  /** The chosen one stands in the middle, also when there is more room or the words get wider. Nobody sees it get there. */
  function stand() {
    const node = track && list(track)[turn * options.length + Math.max(0, at)];
    if (!view || !node || !jelly.scrolls || gliding || touched) return;
    view.scrollLeft += away(node);
    left = view.scrollLeft;
    jelly.place();
  }
  $effect(() => {
    void copies;
    untrack(() => { turn = (copies - 1) / 2; });
    void tick().then(stand);
  });
  $effect(() => (view && jelly.scrolls ? resized(stand, view, view.firstElementChild as HTMLElement) : undefined));
  // Chosen from outside.
  $effect(() => { const now = value; untrack(() => { if (known !== undefined && known !== now) void tick().then(() => show()); known = now; }); });
  $effect(() => () => { stop(); clearTimeout(rest); });

  function key(event: KeyboardEvent) {
    const back = getComputedStyle(track!).direction === 'rtl' ? 1 : -1;
    const step = ({ ArrowLeft: back, ArrowUp: -1, ArrowRight: -back, ArrowDown: 1 } as Record<string, -1 | 1>)[event.key];
    const open = options.flatMap((option, index) => (option.disabled ? [] : [index]));
    let next = step ? go(step) : event.key === 'Home' ? open[0] : event.key === 'End' ? open.at(-1) : undefined;
    if (next === undefined) return;
    if (!step) pick(next);
    event.preventDefault();
    list(track!)[((copies - 1) / 2) * options.length + next]?.focus({ preventScroll: true });
  }
  function press(event: MouseEvent, index: number, copy: number) {
    if (mine) return;
    // The press has chosen it already. With a key held down a link opens somewhere else, and nothing changes here.
    if (jelly.done()) return event.preventDefault();
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (options[index].href) mine = true;
    pick(index, undefined, copy);
    mine = false;
  }
</script>

{#snippet inside(option: Choice)}{#if item}{@render item(option)}{:else}{#if option.icon}<Icon name={option.icon} />{/if}<Text>{option.label}</Text>{/if}{/snippet}

<div class="row">
  {#if arrows}<Button bare material="none" icon="left" label="The one before" onclick={() => go(-1)} />{/if}
  <!-- `data-lg-segmented` tells the glass that what is written here is recoloured by what passes over it. -->
  <svelte:element this={leads ? 'nav' : 'div'} class="track" class:large data-body role={leads ? undefined : 'radiogroup'} aria-label={label} tabindex="-1" data-lg-segmented bind:this={track} onkeydown={key}>
    <!-- svelte-ignore a11y_no_static_element_interactions (a hand on it only moves it) -->
    <div class="view" class:scrolls={jelly.scrolls} bind:this={view} onscroll={scrolled} onpointerdown={taken} onwheel={() => { taken(); rests(); }} ontouchstart={() => { finger = true; }} ontouchend={lifts} ontouchcancel={lifts}>
      <div class="list">
        {#each slots as { option, index, copy, real } (`${copy}-${option.value}`)}
          {@const chosen = index === at}
          {#if option.href}
            <a href={option.disabled ? undefined : option.href} data-lg-segment data-tone={option.tone} data-selected={chosen && copy === turn ? '' : undefined} aria-current={chosen ? 'page' : undefined} aria-disabled={option.disabled || undefined} aria-hidden={!real || undefined} tabindex={real ? 0 : -1} draggable="false" onclick={(event) => press(event, index, copy)}>{@render inside(option)}</a>
          {:else}
            <button type="button" id={real ? `${id}-${index}` : undefined} role="radio" data-lg-segment data-tone={option.tone} data-selected={chosen && copy === turn ? '' : undefined} aria-checked={chosen} aria-hidden={!real || undefined} disabled={option.disabled} tabindex={real && index === Math.max(0, at) ? 0 : -1} onclick={(event) => press(event, index, copy)}>{@render inside(option)}</button>
          {/if}
        {/each}
      </div>
    </div>
  </svelte:element>
  {#if arrows}<Button bare material="none" icon="right" label="The one after" onclick={() => go(1)} />{/if}
</div>

<style>
  .row { display: flex; align-items: center; width: fit-content; max-width: 100%; min-width: 0; }
  .track {
    --lg-segment-selected-color: var(--highlight);
    position: relative;
    display: block;
    flex: 0 1 auto;
    --high: var(--outer-height, var(--size-control));
    min-width: var(--high);
    height: var(--high);
    padding: var(--space-tight);
    border-radius: var(--radius-round);
    pointer-events: auto;
    user-select: none;
    -webkit-user-select: none;
  }
  /* by hand: two controls */
  .large { height: calc(2 * var(--size-control)); }
  /* by hand: as far round a picture as the bar is round the choice, on both sides */
  .large :is(button, a) { --outer-height: calc(2 * var(--size-control) - 4 * var(--space-tight)); padding-inline: var(--space-tight); }
  .view { height: 100%; border-radius: inherit; overflow: hidden; }
  .view.scrolls { overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; touch-action: pan-x; }
  /* Each as wide as what it says but never narrower than it is high, and the whole as wide as they are together. */
  .list { display: grid; grid-auto-flow: column; grid-auto-columns: max-content; width: max-content; height: 100%; }
  button, a { position: relative; display: flex; justify-content: center; align-items: center; gap: var(--space-nest); min-width: calc(var(--high) - 2 * var(--space-tight)); min-height: 0; margin: 0; padding: 0 calc(var(--space-gap) - var(--space-tight)); border: 0; border-radius: var(--radius-round); background: none; color: inherit; font: inherit; text-decoration: none; white-space: nowrap; cursor: pointer; }
  /* Inside, because the row is cut off at its ends. */
  :is(button, a):focus-visible { outline-offset: calc(-1 * var(--size-line)); }
  /* All of them step back. The glass, or the rule at the end without it, gives the chosen one its ink. */
  button, a { color: color-mix(in srgb, currentColor var(--opacity-rest), transparent); }
  button:disabled, a[aria-disabled] { color: color-mix(in srgb, currentColor var(--opacity-off), transparent); opacity: 1; cursor: default; }
  /* A bar that is no glass draws its own boxes under the words. */
  .track:has(> :global([data-plain-shape])) :is(button:not(:disabled), a:not([aria-disabled])) { color: color-mix(in srgb, currentColor max(var(--opacity-rest), var(--least)), transparent); }
  .track:has(> :global([data-plain-shape])) :is(button, a)[data-selected] { color: var(--highlight); }
  .track:has(> :global([data-plain-shape])) :is(button, a)[data-selected][data-tone='success'] { color: var(--success); }
  .track:has(> :global([data-plain-shape])) :is(button, a)[data-selected][data-tone='warning'] { color: var(--warning); }
  .track:has(> :global([data-plain-shape])) :is(button, a)[data-selected][data-tone='info'] { color: var(--info); }
  .track:has(> :global([data-plain-shape])) :is(button, a)[data-selected][data-tone='danger'] { color: var(--danger); }
  .track:global([data-lg-fallback]) { background: var(--fill-shade); }
  .track:global([data-lg-fallback]) [data-selected] { --own: var(--highlight); --_lg-selection: var(--own); background: color-mix(in srgb, var(--own) var(--opacity-hover), transparent); color: var(--own); }
  .track:global([data-lg-fallback]) [data-tone='success'] { --own: var(--success); }
  .track:global([data-lg-fallback]) [data-tone='warning'] { --own: var(--warning); }
  .track:global([data-lg-fallback]) [data-tone='info'] { --own: var(--info); }
  .track:global([data-lg-fallback]) [data-tone='danger'] { --own: var(--danger); }
</style>
