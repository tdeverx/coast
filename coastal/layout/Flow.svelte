<!--
  Steps under each other with a line from each to the next, on a canvas without an end. Where a step has several ways on, they stand side by side and each goes its own way.
  It opens with all of it in sight. From there it goes where a hand takes it, nearer and further off too, and the dots go on in every direction.
  The steps find their own places, so nobody has to tidy up and every distance stays the same.
-->
<script lang="ts" generics="T extends FlowStep">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import Text from '../elements/Text.svelte';
  import Fade from '../materials/Fade.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { fits, roam } from '../materials/roam';
  import { together } from '../materials/together';
  import { useAside } from './aside.svelte';
  import type { FlowPlace, FlowStep, FlowWay } from './flow';
  let { label, title, steps, lit, at, whole = $bindable(true), within = false, full = false, aside = false, onadd, takes = () => true, start, children }: {
    /** For a screen reader. */
    label: string;
    /** Its name, on the canvas over the first step. */
    title?: string;
    /** From the top down. After one with `ways` nothing follows, what comes next stands in those. */
    steps: T[];
    /** What something passed on its way, by the ids of steps and by `step/way`. Those lines are bright. See `passed`. */
    lit?: ReadonlySet<string>;
    /** What is being looked at or set up: the `id` of a step, a whole way as `step/way`, or the place where one is to come in. It comes near and to the middle, and once there is none any more, all of it is in sight again. */
    at?: string | FlowPlace;
    /** All of it is in sight. A hand that moves the canvas ends that, and setting it brings it back. */
    whole?: boolean;
    /** It is as high as what it stands in. For above the options in a side. */
    within?: boolean;
    /** It is all there is to the page: the canvas is the screen, also under what stands along its edges. */
    full?: boolean;
    /** A side stands over the end of it. The dots go on under that, the steps run out before it, and what is looked at stands clear of it. Not on a screen too small for both. */
    aside?: boolean;
    /** Something is to come in at a place. Every line then gets a plus for it. */
    onadd?: (place: FlowPlace) => void;
    /** Whether something can come in at a place, for when it can't everywhere. Without this it can. */
    takes?: (place: FlowPlace) => boolean;
    /** Stands in the middle while there are no steps. */
    start?: Snippet;
    /** Draws a step, one panel wide. */
    children: Snippet<[step: T]>;
  } = $props();
  const { arrive, follow, share } = useMotion(), link = useLink(), side = useAside();
  let there = false;
  $effect(() => { there = true; });
  /** How far down the page it would start, so it can go on up to the top. */
  let above = $state(0);
  const far = (node: HTMLElement) => { let y = 0; for (let at: HTMLElement | null = node; at; at = at.offsetParent as HTMLElement | null) y += at.offsetTop; return y; };
  const fills: Attachment<HTMLElement> = (view) => {
    const page = view.closest<HTMLElement>('main');
    if (!full || !page) return;
    const read = () => { above = Math.max(0, far(view) - parseFloat(getComputedStyle(view).marginTop) - far(page)); };
    const leave = together(view, read), stop = resized(read, page, view);
    return () => { leave(); stop(); };
  };
  const open = (place: FlowPlace) => !!onadd && takes(place);
  const adds = (place: FlowPlace) => typeof at === 'object' && at.after === place.after && at.way === place.way;
  let view = $state<HTMLElement>(), sheet = $state<HTMLElement>(), dots = $state<HTMLElement>(), roams: ReturnType<typeof roam> | undefined;
  const key = $derived(typeof at === 'object' ? `${at.after}/${at.way ?? ''}` : at);
  /** What there is to see it in, clear of what stands along the edges. */
  const room = () => {
    const css = getComputedStyle(view!), pad = (side: string) => parseFloat(css.getPropertyValue(`scroll-padding-${side}`)) || 0, x = pad('left'), y = pad('top');
    return { x, y, width: Math.max(1, view!.clientWidth - x - pad('right')), height: Math.max(1, view!.clientHeight - y - pad('bottom')) };
  };
  /** What is looked at, or all of it, unless a hand put it somewhere else. */
  const aim = () => {
    const wide = sheet!.offsetWidth, one = key && sheet!.querySelector<HTMLElement>('[data-at]');
    if (!one) return whole ? fits({ x: -wide / 2, y: 0, width: Math.max(1, wide), height: Math.max(1, sheet!.offsetHeight) }, room()) : undefined;
    const all = sheet!.getBoundingClientRect(), box = one.getBoundingClientRect(), zoom = all.width / wide || 1;
    const there = { x: (box.left - all.left) / zoom - wide / 2, y: (box.top - all.top) / zoom, width: Math.max(1, box.width / zoom), height: Math.max(1, box.height / zoom) }, clear = room();
    // A way that is too long to read in one go is seen from its start. by hand: as small as its words are still read
    return fits(one.matches('.way') ? { ...there, height: Math.min(there.height, clear.height / Math.min(0.7, clear.width / there.width)) } : there, clear);
  };
  $effect(() => {
    if (!view || !sheet || !dots) return;
    const node = view, moves = sheet, under = dots;
    return untrack(() => {
      const now = roams = roam(link, node, { aim, taken: () => (whole = false), put: ({ x, y, zoom }) => {
        // by hand: half, in percent
        moves.style.translate = `calc(${x.toFixed(2)}px - ${(50 * zoom).toFixed(3)}%) ${y.toFixed(2)}px`;
        moves.style.scale = zoom.toFixed(4);
        // Far off there are fewer dots, or they would run into each other. by hand: fewer dots before they run together
        for (const [name, value] of Object.entries({ '--x': `${x.toFixed(2)}px`, '--y': `${y.toFixed(2)}px`, '--zoom': zoom.toFixed(4), '--every': zoom < 0.35 ? '4' : zoom < 0.7 ? '2' : '1' })) under.style.setProperty(name, value);
      } });
      const leave = together(node, now.again), stop = resized(now.again, node, moves);
      return () => { leave(); stop(); now.stop(); };
    });
  });
  /** Something else is looked at, or all of it again. That a hand took it is no reason to go anywhere. */
  let looked = untrack(() => ({ key, whole }));
  /** More steps or fewer move the others along. What it opened from, or closes into, stays under the eye until the canvas goes on from there. */
  const stood = (id?: string) => { const box = id && sheet?.querySelector(`[data-step="${CSS.escape(id)}"]`)?.getBoundingClientRect(); return box ? { x: box.left + box.width / 2, y: box.top } : undefined; };
  let was: { id: string; x: number; y: number } | undefined;
  $effect.pre(() => {
    void steps;
    const next = key?.split('/')[0];
    untrack(() => { was = undefined; for (const id of [looked.key?.split('/')[0], next]) { const at = stood(id); if (at) { was = { id: id!, ...at }; break; } } });
  });
  $effect(() => { const goes = key !== looked.key || (whole && !looked.whole); looked = { key, whole }; if (!goes) return; untrack(() => { const now = stood(was?.id); if (was && now) roams?.shift(was.x - now.x, was.y - now.y); roams?.go(); }); });
  /** Someone goes through it with the keyboard. */
  const onfocusin = ({ target }: FocusEvent) => { if (target instanceof HTMLElement && target !== view && target.matches(':focus-visible')) roams?.show(target, room()); };
  /** How much of the side is there, and how wide it is, in px. */
  let much = $state(0), wide = $state(0);
  const beside = (now: number) => {
    much = Math.min(1, Math.max(0, now));
    if (now > 0 && view) { const { x, width } = room(); wide = Math.round((view.clientWidth - 2 * x - width) / now); }
    roams?.again();
  };
  const is = (id: string) => !!lit?.has(id);
  /** Whether the line from the middle to the way that was taken runs over this half of another. */
  const over = (step: T, half: number) => {
    const taken = step.ways!.findIndex((way) => is(`${step.id}/${way.id}`)), middle = (step.ways!.length - 1) / 2;
    return taken >= 0 && half > Math.min(taken, middle) && half < Math.max(taken, middle);
  };
</script>

{#snippet join(place: FlowPlace, on: boolean, name?: string, last = false)}
  <div class="join">
    {#if !place.way}<span class="line" class:on></span>{/if}
    {#if open(place)}<div data-at={adds(place) || undefined}><Button size="small" bare={!name} icon="plus" label={name ?? 'Add here'} pressed={adds(place)} onclick={() => onadd!(place)} /></div>{:else if name}<div class="name"><Text role="small" quiet={!on}>{name}</Text></div>{/if}
    {#if !last}<span class="line" class:on></span>{/if}
  </div>
{/snippet}

{#snippet column(steps: T[], from?: { step: T; way: FlowWay })}
  {#if from && (steps.length || from.way.label || open({ after: from.step.id, way: from.way.id }))}{@render join({ after: from.step.id, way: from.way.id }, is(`${from.step.id}/${from.way.id}`), from.way.label, !steps.length)}{/if}
  {#each steps as step, i (step.id)}
    <div class="step" role="listitem" data-step={step.id} data-at={at === step.id || undefined} {@attach arrive(() => untrack(() => there))}>{@render children(step)}</div>
    {#if step.ways?.length}
      <span class="line" class:on={step.ways.some((way) => is(`${step.id}/${way.id}`))}></span>
      <div class="ways">{#each step.ways as way, i (way.id)}<div class="way" role="list" aria-label={way.label || undefined} data-at={at === `${step.id}/${way.id}` || undefined}>
        <!-- by hand: a quarter to each side, where the line turns -->
        <div class="turn" class:on={is(`${step.id}/${way.id}`)}><span class:over={over(step, i - 0.25)}></span><span class:over={over(step, i + 0.25)}></span></div>
        {@render column(way.steps as T[], { step, way })}
      </div>{/each}</div>
    {:else if i < steps.length - 1 || open({ after: step.id })}{@render join({ after: step.id }, i < steps.length - 1 && is(step.id) && is(steps[i + 1].id), undefined, i === steps.length - 1)}{/if}
  {/each}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex (it moves, so the keyboard has to reach it) -->
<div class="view" class:within class:full class:railed={side.rail && !within} role="group" aria-label={label} tabindex="0" bind:this={view} {onfocusin} {@attach fills} {@attach follow('--above', () => above)} {@attach share('--beside', () => aside, 'push', { hear: beside })}>
  <div class="dots" bind:this={dots}></div>
  <Fade edge="right" late stands={wide} much={wide > 0 ? much : 0}>
    <div class="sheet" role="list" bind:this={sheet}>{#if title && steps.length}<div class="title"><Text as="h1" role="title">{title}</Text></div>{/if}{#if steps.length || !start}{@render column(steps)}{:else}<div class="start">{@render start()}</div>{/if}</div>
  </Fade>
</div>

<style>
  .view {
    --beside: 0; --clear: 0px; --wide: min(var(--size-panel), var(--width-page));
    position: relative; height: var(--size-hero); overflow: clip; overscroll-behavior: contain; touch-action: none; -webkit-user-select: none; user-select: none; cursor: grab; pointer-events: auto;
    /* Nothing scrolls. This is what stands along the edges, for whoever asks how much room there is. */
    scroll-padding: var(--space-edge) calc(var(--space-edge) + var(--beside) * clamp(0px, (100vw - 2 * var(--width-side)) * 1000, var(--width-side) - var(--clear))) var(--space-edge) var(--space-edge);
  }
  .view:global([data-held]) { cursor: grabbing; }
  /* The section it is in keeps clear of the `Rail`, and that is where the side comes. */
  .railed { --clear: calc(var(--space-edge) + var(--size-control)); }
  .full { --above: 0px; height: 100svh; margin-block: calc(-1 * var(--above)) calc(-1 * var(--reach-blur)); scroll-padding-block: var(--reach-blur); }
  /* by hand: its own edges and those of the page */
  .within { --wide: min(var(--size-panel), calc(100vw - 4 * var(--space-edge))); height: 100%; }
  /* Two steps side by side are sixteen dots apart, so the middle of each is on one, and so is the middle between them. They start one dot past the edge and never go further than that, so there is no end to them. */
  .dots {
    /* by hand: dots from one step to the next */
    --x: 0px; --y: 0px; --zoom: 1; --every: 1; --tile: calc((var(--wide) + var(--space-gap)) / 16 * var(--zoom) * var(--every)); --dot: color-mix(in srgb, var(--ink) var(--opacity-off), transparent);
    position: absolute; inset: calc(-1 * var(--tile)); translate: mod(var(--x), var(--tile)) mod(var(--y), var(--tile)); pointer-events: none;
    background: radial-gradient(circle, var(--dot) calc(var(--size-line) / 2), transparent var(--size-line)) calc(var(--tile) / -2) calc(var(--tile) / -2) / var(--tile) var(--tile);
  }
  .sheet { position: absolute; left: 0; top: 0; width: max-content; transform-origin: 0 0; pointer-events: auto; }
  .sheet, .way { display: flex; flex-direction: column; align-items: center; }
  .title { padding-block-end: var(--space-gap); }
  .step { width: var(--wide); }
  .join { display: flex; flex-direction: column; align-items: center; }
  .name { padding-block: var(--space-tight); }
  .line, .turn { --wire: var(--fill-ahead); }
  .on { --wire: var(--ink); }
  .turn > span { --across: var(--fill-ahead); }
  .turn > .over { --across: var(--ink); }
  .line { width: var(--size-thread); height: var(--space-gap); background: var(--wire); transition: background var(--motion); }
  .ways { display: flex; align-items: start; gap: var(--space-gap); }
  /* From the line above to the middle of this way: across half the gap on either side, and down at the ends with a corner. */
  .turn { display: grid; grid-template-columns: 1fr 1fr; align-self: stretch; height: var(--space-gap); margin-inline: calc(var(--space-gap) / -2); }
  .turn > span { --corner: var(--space-gap); box-sizing: border-box; border: 0 solid var(--wire); border-block-start: var(--size-thread) solid var(--across); }
  .way:first-child > .turn > :first-child, .way:last-child > .turn > :last-child { border-block-start-width: 0; }
  .turn > :first-child { margin-inline-end: calc(var(--size-thread) / -2); border-inline-end-width: var(--size-thread); }
  .turn > :last-child { margin-inline-start: calc(var(--size-thread) / -2); }
  .way:first-child > .turn > :first-child { border-inline-end-width: 0; }
  .way:first-child > .turn > :last-child { border-inline-start-width: var(--size-thread); border-start-start-radius: var(--corner); }
  .way:last-child > .turn > :first-child { border-start-end-radius: var(--corner); }
  .way:only-child > .turn > :last-child { border-radius: 0; }
</style>
