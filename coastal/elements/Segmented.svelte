<!--
  One of a few, side by side, on one piece of glass. A press sends clear glass over to it, a hand on the chosen one takes it along, and it colours what it passes over.
  When there are more than fit the clear glass stands still in the middle and they flow under it, round without an end. The one that lands there is chosen.
-->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import { useJelly } from '../materials/jelly.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { connecting } from '../materials/liquid-glass/connect.svelte';
  import { useMaterialScene } from '../materials/liquid-glass/scene-context';
  import { resized } from '../materials/resized';
  import { throws, waits } from '../tokens/hands';
  import Arrow from './Arrow.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Text from './Text.svelte';
  type Choice = { value: string; label: string; icon?: IconName; disabled?: boolean; href?: string; tone?: 'success' | 'warning' | 'info' | 'danger' };
  let { label, options, value = $bindable(), arrows = false, upright = false, size = 'control', bare = false, live = false, connected, from, out, item, onhold, onchange }: {
    /** For a screen reader. */
    label: string;
    /** With `href` they are links, and the whole is a way to get round the app. With a `tone` it is in that colour while it is chosen. */
    options: Choice[];
    value: string;
    /** An `Arrow` at either end, for the one before and the one after. */
    arrows?: boolean;
    /** Under each other, for a side of the page. It is as high as they are together, or as there is room, and they flow under the glass where that is less. A `tone` only tints them. */
    upright?: boolean;
    /** One control high, or as high as what stands nested in one, with small words. */
    size?: 'control' | 'small';
    /** Only the icons, each in a circle. Its label is what a screen reader says, and what shows when a pointer rests on it. */
    bare?: boolean;
    /** For what is there at once, like a place in a list: a hand anywhere on it takes the glass along, and each it comes to is chosen right away. What is chosen from outside slides there without coming up. */
    live?: boolean;
    /** One with its neighbour in a `Group`, like a `Button`: it flows into what opens beside it, and back out. */
    connected?: boolean;
    /** What it is one with while `connected`, when that is not the nearest. */
    from?: HTMLElement;
    /** For one that comes out of a button: it opens from its middle to both sides, and closes back into that. It has all of its width from the start, and then its choices never flow. */
    out?: boolean;
    /** Draws a choice in its own way. Words, icons and small pictures, nothing that can be pressed. */
    item?: Snippet<[option: Choice]>;
    /** A hand is on it, or has let go. */
    onhold?: (on: boolean) => void;
    /** Hears which, and whether that was back (-1) or on (1). */
    onchange?: (value: string, direction: -1 | 1) => void;
  } = $props();
  const id = $props.id(), { scroll, share } = useMotion(), link = useLink(), scene = useMaterialScene();
  /** On its way into another glass, or one with it. */
  let flowing = $state(untrack(() => connected ?? false));
  /** With `out`: as wide as its choices, which it is only once it is open. */
  const broad = (node: HTMLElement) => { const list = view!.firstElementChild as HTMLElement; return resized(() => node.style.setProperty('--whole', `${list.offsetWidth}px`), list); };
  const connect = connecting(() => connected ?? false, link, () => scene?.(), undefined, () => from, (on) => { flowing = on; });
  let track = $state<HTMLElement>(), view = $state<HTMLElement>();
  /** Which way they go. */
  const along = $derived(upright ? 'scrollTop' : 'scrollLeft');
  const start = (box: DOMRect) => (upright ? box.y : box.x), long = (box: DOMRect) => (upright ? box.height : box.width), end = (box: DOMRect) => start(box) + long(box);
  /** How much larger it is drawn than it is laid out. */
  const drawnAt = () => long(view!.getBoundingClientRect()) / (upright ? view!.offsetHeight : view!.offsetWidth) || 1;
  const at = $derived(options.findIndex((option) => option.value === value));
  const leads = $derived(options.some(({ href }) => href));
  /** Going round, the whole list stands there three times. The middle one is the real one, the others only fill the view. */
  let turn = $state(0);
  const list = (node: HTMLElement) => [...node.querySelectorAll<HTMLElement>('[data-lg-segment]')];
  const jelly = useJelly({ track: () => track, view: () => view, lists: () => copies, colours: () => slots.map(({ option }) => (option.tone ? `var(--${option.tone})` : undefined)), choices: list, at: () => (at < 0 ? -1 : turn * options.length + at), pick: (index) => pick(index % options.length, undefined, Math.floor(index / options.length)),
    upright: () => upright, live: () => live, joins: () => flowing, fits: () => out !== undefined, onhold: (on) => onhold?.(on),
    flow: { by: (px) => { if (!view) return; view[along] += px; link.moved([view]); wrap(); if (live) passes(); jelly.place(false); }, land } });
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
    return (start(to) + long(to) / 2 - start(box) - long(box) / 2) / drawnAt();
  }
  /** Brings the chosen one to the middle, with the others gliding along. */
  function show(speed?: number) {
    const node = track && list(track)[turn * options.length + at];
    if (!view || !node || !jelly.scrolls) return;
    const by = away(node);
    stop(); clearTimeout(rest);
    gliding = true; touched = false;
    if (Math.abs(by) > 1) jelly.flows(true);
    stop = scroll(view, by, () => { gliding = false; wrap(); follow(); jelly.place(); jelly.flows(false); }, speed, upright);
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
      const all = list(track), far = (start(all[options.length].getBoundingClientRect()) - start(all[0].getBoundingClientRect())) / drawnAt();
      const box = view.getBoundingClientRect(), middle = start(box) + long(box) / 2, first = all[options.length].getBoundingClientRect(), last = all[2 * options.length - 1].getBoundingClientRect();
      const low = Math.min(start(first), start(last)), high = Math.max(end(first), end(last)), by = middle < low ? -Math.abs(far) : middle >= high ? Math.abs(far) : 0;
      if (by) { view[along] -= by; turn = Math.min(2, Math.max(0, turn - Math.sign(by * far))); jelly.place(); }
    }
    left = view[along];
  }
  /** Which copy of the chosen one is nearest to the middle of the view. */
  function follow() {
    // by hand: the same three
    if (!view || !track || at < 0 || copies < 3) return;
    const all = list(track), box = view.getBoundingClientRect(), off = (copy: number) => { const one = all[copy * options.length + at].getBoundingClientRect(); return Math.abs(start(one) + long(one) / 2 - start(box) - long(box) / 2); };
    const best = [0, 1, 2].reduce((a, b) => (off(b) < off(a) ? b : a));
    if (best !== turn) { turn = best; jelly.place(); }
  }
  function scrolled() {
    if (!view || Math.abs(view[along] - left) < 0.5) return;
    left = view[along];
    if (gliding || !jelly.scrolls) return;
    jelly.flows(true);
    if (live && touched) passes(); else follow();
    rests();
  }
  /** Whichever flows through the middle is chosen, and nothing is brought there. */
  function passes() {
    let best = -1, least = Infinity;
    list(track!).forEach((node, i) => { const off = Math.abs(away(node)); if (off < least && !options[i % options.length]!.disabled) { best = i; least = off; } });
    if (best < 0) return;
    const next = options[best % options.length]!, before = at;
    turn = Math.floor(best / options.length);
    if (next.value !== value) { known = value = next.value; onchange?.(next.value, options.indexOf(next) < before ? -1 : 1); }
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
    view[along] += away(node);
    left = view[along];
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

{#snippet inside(option: Choice)}{#if item}{@render item(option)}{:else}{#if option.icon}<Icon name={option.icon} size={size === 'small' ? 'small' : undefined} />{/if}{#if !(bare && option.icon)}<Text role={size === 'small' ? 'small' : 'body'} counts={upright}>{option.label}</Text>{/if}{/if}{/snippet}

{#snippet whole()}<div class="row" class:upright class:opens={out !== undefined} data-size={size} {@attach out !== undefined && share('--open', () => out, 'push')} {@attach out !== undefined && broad}>
  {#if arrows}<Arrow way="back" label="The one before" onclick={() => go(-1)} />{/if}
  <!-- It says itself how much ink each has, so what it stands in, like a pill that can be pressed, takes none away. `data-lg-segmented` tells the glass that what is written here is recoloured by what passes over it. -->
  <svelte:element this={leads ? 'nav' : 'div'} class="track" class:flowing data-body data-ink="whole" role={leads ? undefined : 'radiogroup'} aria-orientation={upright && !leads ? 'vertical' : undefined} aria-label={label} tabindex="-1" data-lg-segmented bind:this={track} onkeydown={key}>
    <!-- svelte-ignore a11y_no_static_element_interactions (a hand on it only moves it) -->
    <div class="view" class:scrolls={jelly.scrolls} bind:this={view} onscroll={scrolled} onpointerdown={taken} onwheel={() => { taken(); rests(); }} ontouchstart={() => { finger = true; }} ontouchend={lifts} ontouchcancel={lifts}>
      <div class="list">
        {#each slots as { option, index, copy, real } (`${copy}-${option.value}`)}
          {@const chosen = index === at}
          {#if option.href}
            <a href={option.disabled ? undefined : option.href} data-lg-segment aria-label={bare ? option.label : undefined} title={bare ? option.label : undefined} data-tone={option.tone} data-selected={chosen && copy === turn ? '' : undefined} aria-current={chosen ? 'page' : undefined} aria-disabled={option.disabled || undefined} aria-hidden={!real || undefined} tabindex={real ? 0 : -1} draggable="false" onclick={(event) => press(event, index, copy)}>{@render inside(option)}</a>
          {:else}
            <button type="button" id={real ? `${id}-${index}` : undefined} role="radio" data-lg-segment aria-label={bare ? option.label : undefined} title={bare ? option.label : undefined} data-tone={option.tone} data-selected={chosen && copy === turn ? '' : undefined} aria-checked={chosen} aria-hidden={!real || undefined} disabled={option.disabled} tabindex={real && index === Math.max(0, at) ? 0 : -1} onclick={(event) => press(event, index, copy)}>{@render inside(option)}</button>
          {/if}
        {/each}
      </div>
    </div>
  </svelte:element>
  {#if arrows}<Arrow way="on" label="The one after" onclick={() => go(1)} />{/if}
</div>{/snippet}

{#if connected === undefined}{@render whole()}{:else}<div data-lg-piece data-connected={connected} inert={connected} {@attach connect}>{@render whole()}</div>{/if}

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
  [data-size='small'] .track { --high: var(--size-control-small); }
  /* It is a circle at first, in the middle of the room all of it takes. */
  .opens { --open: 0; --whole: 0px; justify-content: center; max-width: none; width: calc(var(--whole) + 2 * var(--space-tight)); height: var(--outer-height, var(--size-control)); }
  .opens .track { flex: none; width: calc(var(--high) + max(0, var(--open)) * (var(--whole) + 2 * var(--space-tight) - var(--high))); }
  .opens .view { display: flex; justify-content: center; }
  .opens .list { flex: none; }
  .view { height: 100%; border-radius: inherit; overflow: hidden; }
  .view.scrolls { overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; touch-action: pan-x; }
  /* Each as wide as what it says but never narrower than it is high, and the whole as wide as they are together. */
  .list { display: grid; grid-auto-flow: column; grid-auto-columns: max-content; width: max-content; height: 100%; }
  button, a { position: relative; display: flex; justify-content: center; align-items: center; gap: var(--space-nest); min-width: calc(var(--high) - 2 * var(--space-tight)); min-height: 0; margin: 0; padding: 0 calc(var(--space-gap) - var(--space-tight)); border: 0; border-radius: var(--radius-round); background: none; color: inherit; font: inherit; text-decoration: none; white-space: nowrap; cursor: pointer; }
  /* Under each other: all as wide as the widest, and each as high as a circle in it, or as low as its words where there is less room. What it is in says how high it can get. */
  .upright { flex-direction: column; width: max-content; max-height: 100%; min-height: 0; }
  .upright .track { flex: 0 1 auto; display: flex; flex-direction: column; width: max-content; min-height: var(--high); height: auto; max-height: 100%; touch-action: pan-x; }
  .upright .view { flex: 0 1 auto; display: flex; flex-direction: column; height: auto; min-height: 0; }
  .upright .view.scrolls { overflow: hidden auto; overscroll-behavior: contain; touch-action: pan-y; }
  .upright .list { flex: 0 1 auto; display: flex; flex-direction: column; width: auto; height: auto; min-height: 0; }
  .upright .scrolls .list { flex: none; }
  .upright :is(button, a) { flex: 0 1 calc(var(--high) - 2 * var(--space-tight)); min-height: auto; padding: 0 calc(var(--space-tight) / 2); }
  /* Inside, because the row is cut off at its ends. */
  :is(button, a):focus-visible { outline-offset: calc(-1 * var(--size-line)); }
  /* All of them step back. The glass, or the rule at the end without it, gives the chosen one its ink. */
  button, a { color: color-mix(in srgb, currentColor var(--opacity-rest), transparent); }
  button:disabled, a[aria-disabled] { color: color-mix(in srgb, currentColor var(--opacity-off), transparent); opacity: 1; cursor: default; }
  /* The glass of a group knows of no words, so on the way they have their own ink. */
  .flowing [data-selected]:not(:disabled, [aria-disabled]) { color: var(--highlight); }
  /* A bar that is no glass draws its own boxes under the words. */
  .track:has(> :global([data-plain-shape])) :is(button:not(:disabled), a:not([aria-disabled])) { color: color-mix(in srgb, currentColor max(var(--opacity-rest), var(--least)), transparent); }
  .track:has(> :global([data-plain-shape])) :is(button, a)[data-selected] { color: var(--highlight); }
  .track:has(> :global([data-plain-shape])) :is(button, a)[data-selected][data-tone] { color: var(--tone); }
  .track:global([data-lg-fallback]) { background: var(--fill-shade); }
  .track:global([data-lg-fallback]) [data-selected] { --own: var(--highlight); --_lg-selection: var(--own); background: color-mix(in srgb, var(--own) var(--opacity-hover), transparent); color: var(--own); }
  .track:global([data-lg-fallback]) [data-tone] { --own: var(--tone); }
</style>
