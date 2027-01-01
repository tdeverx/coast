<!--
  A page as one line from what was to what is to come, with everything on it as a `Stop`. It opens at the one you are at, and goes back there.
  The line is lit up to that one.
-->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import { useLink } from '../materials/linked.svelte';
  import { screen } from '../tokens/screen';
  import { turnedBy } from '../materials/turned';
  import { lay } from './lay';
  import { columnsOf, drawnOf, type Drawn, type Halt, type StopLine } from './rails';
  import { resized } from '../materials/resized';
  import { provideStops } from './line.svelte';
  let { label, at, away = $bindable(), look = $bindable(), rails, children }: {
    /** For a screen reader. */
    label: string;
    /** The `id` of the `Stop` you are at. The page opens there, and glides along when it is another one. */
    at: string;
    /** Which way that is once it is out of sight, for a button that leads back. */
    away?: 'up' | 'down';
    /** What is on the screen, by the `from` and `to` of each `Stop`, for the bar at the foot, see `Controls`. */
    look?: number;
    /** Several stories in place of one, each with a line of its own down the side, in its colour. The first is the main one. Which is whose is said by the `rail` of each `Stop`, and where one runs into another by its `meets`. */
    rails?: StopLine[];
    /** Each one a `Stop`. */
    children: Snippet;
  } = $props();
  const link = useLink();
  let element = $state<HTMLElement>(), stop = () => {}, opened: string | undefined;
  provideStops(() => at);
  const page = () => document.scrollingElement as HTMLElement;
  const here = () => element?.querySelector<HTMLElement>(`[data-stop="${CSS.escape(at)}"]`);
  /** Under the strip along the top, with a last look at what came before it. */
  const place = () => { const node = here(); return node ? page().scrollTop + node.getBoundingClientRect().top - turnedBy(node) - parseFloat(getComputedStyle(node).scrollMarginTop) : 0; };
  /** Goes back to where you are. */
  export function back() { free(); stop = link.glideTo(page(), place); }

  // Which stretch of the page is which stretch of the line. Between two of them the line stands still.
  let drawn = $state.raw<Drawn[]>([]);
  const stops = () => [...(element?.querySelectorAll<HTMLElement>('[data-stop]') ?? [])];
  const said = (node: HTMLElement) => ({ rail: node.dataset.rail, meets: node.dataset.meets?.split(' ') ?? [] });
  /** Makes room for as many lines as there are beside each other, before anything is measured. */
  const room = () => {
    if (!rails || !element) return;
    const columns = columnsOf(rails, stops().map(said));
    element.style.setProperty('--rails', String(Math.max(1, ...[...columns.values()].map((at) => at + 1))));
    return columns;
  };
  const draw = () => {
    const columns = room();
    if (!rails || !element || !columns) return;
    const all = stops(), top = element.getBoundingClientRect().top;
    const halts = all.map((node): Halt => {
      const box = node.getBoundingClientRect(), dot = node.querySelector<HTMLElement>('.dot')?.getBoundingClientRect(), inner = node.querySelector<HTMLElement>('.what')!.getBoundingClientRect();
      return { ...said(node), passed: node.dataset.lit !== undefined, y: (dot ? dot.top + dot.height / 2 : box.top) - top, full: dot ? undefined : { from: inner.top - top, to: inner.bottom - top } };
    });
    const style = getComputedStyle(element), of = (name: string) => parseFloat(style.getPropertyValue(name));
    drawn = drawnOf(rails, halts, columns, { step: screen.phone ? of('--space-nest') : of('--space-gap'), turn: of('--space-gap'), here: all.findIndex((node) => node.dataset.stop === at) });
  };
  let map: { top: number; bottom: number; from: number; to: number }[] = [];
  /** The page as it opens: how far down it is, and how far down the screen the middle of the one you are at then is. */
  let home = { top: 0, eye: 0 };
  const measure = () => {
    draw();
    const by = element ? turnedBy(element) : 0, box = here()?.getBoundingClientRect(), top = Math.min(Math.max(0, place()), Math.max(0, page().scrollHeight - innerHeight));
    if (box) home = { top, eye: Math.min(innerHeight, page().scrollTop + box.top - by + box.height / 2 - top) };
    map = [...(element?.querySelectorAll<HTMLElement>('[data-from]') ?? [])].map((node) => { const box = node.getBoundingClientRect(); return { top: box.top - by + page().scrollTop, bottom: box.bottom - by + page().scrollTop, from: Number(node.dataset.from), to: Number(node.dataset.to) }; });
    see();
  };
  /** Which height of the page counts as looked at: where the one you are at stands when the page opens, and towards either end of the page more and more its very end. So opened, the page is right there on the line. */
  const eye = (top: number) => {
    const high = innerHeight, end = page().scrollHeight - high, near = (far: number, room: number) => (room > 0 ? Math.min(1, Math.max(0, far / Math.min(high, room))) : 1);
    return top + (top < home.top ? home.eye * near(top, home.top) : high - (high - home.eye) * near(end - top, end - home.top));
  };
  const share = (at: number, from: number, to: number) => (to > from ? Math.min(1, Math.max(0, (at - from) / (to - from))) : 0);
  const lineAt = (height: number) => { const on = map.findLast(({ top }) => top <= height) ?? map[0]; return on && on.from + (on.to - on.from) * share(height, on.top, on.bottom); };
  const heightAt = (spot: number) => { const on = map.find(({ to }) => to >= spot) ?? map.at(-1); return on ? on.from === on.to ? (on.top + on.bottom) / 2 : on.top + (on.bottom - on.top) * share(spot, on.from, on.to) : 0; };
  /** Which scroll brings that place before the eye. */
  const topAt = (spot: number) => {
    const height = heightAt(spot);
    let low = 0, high = Math.max(0, page().scrollHeight - innerHeight);
    // by hand: halved so often, it is right to less than a px
    for (let i = 0; i < 24; i++) { const mid = (low + high) / 2; if (eye(mid) < height) low = mid; else high = mid; }
    return low;
  };
  let goal: number | undefined, held = false, going = false;
  function free() { stop(); goal = undefined; held = going = false; }
  /** Goes to a place on the line, and along with it while it changes. Nothing means that it was let go. */
  export function go(spot?: number) {
    if (spot === undefined) { held = false; if (!going) goal = undefined; return; }
    const first = goal === undefined;
    goal = look = spot; held = true;
    if (going) return;
    if (first) { stop(); going = true; stop = link.glideTo(page(), () => topAt(goal!), () => { going = false; if (!held) goal = undefined; }); }
    else { page().scrollTo({ top: topAt(spot), behavior: 'instant' }); link.moved([page()]); }
  }
  const see = () => { if (goal === undefined) look = lineAt(eye(page().scrollTop)); };
  $effect(() => (element ? resized(measure, element) : undefined));
  // What moves up the line can leave the page exactly as long as it was, and then only the places have changed.
  $effect(() => {
    if (!element) return;
    const places = new MutationObserver(measure);
    places.observe(element, { subtree: true, attributeFilter: ['data-from', 'data-to', 'data-stop'] });
    return () => places.disconnect();
  });
  $effect(() => {
    const now = at;
    if (!element || now === opened) return;
    const first = opened === undefined;
    opened = now;
    void tick().then(() => { room(); if (first) page().scrollTo({ top: place(), behavior: 'instant' }); else untrack(back); measure(); });
  });
  const watch = () => { see(); const box = here()?.getBoundingClientRect(); away = !box || (box.bottom > 0 && box.top < innerHeight) ? undefined : box.bottom <= 0 ? 'up' : 'down'; };
  $effect(() => () => stop());
</script>

<svelte:window onscroll={watch} onresize={measure} onwheel={free} ontouchstart={free} />
<div class="stops" role="group" aria-label={label} class:rails class:phone={screen.phone} bind:this={element}>
  {#if rails}<div class="drawn" aria-hidden="true">{#each drawn as { kind, x, y, wide, high, colour, ahead, left }, i (i)}<span class={kind} class:ahead class:left {@attach lay({ '--x': x, '--y': y, '--wide': wide, '--high': high, '--colour': colour })}></span>{/each}</div>{/if}
  {@render children()}
</div>

<style>
  .stops { display: grid; grid-template-columns: minmax(0, 1fr); }
  /* As wide as there are lines. On a phone they stand closer. */
  .rails { --rails: 1; --outer-rail: calc(var(--rails) * var(--space-gap)); position: relative; }
  .rails.phone { --outer-rail: calc(var(--rails) * var(--space-nest)); }
  .drawn { position: absolute; top: 0; left: calc(var(--space-edge) + var(--size-control) + var(--space-nest)); pointer-events: none; }
  .drawn > * { --x: 0px; --y: 0px; --wide: 0px; --high: 0px; --colour: var(--ink); --line: var(--colour); position: absolute; left: calc(var(--x) - var(--size-thread) / 2); top: var(--y); box-sizing: border-box; }
  /* by hand: as strong as --fill-ahead, in the colour of the line, and solid because lines cross */
  .drawn > .ahead { --line: color-mix(in srgb, var(--colour) calc(3 * var(--opacity-hover)), var(--canvas)); }
  .line { width: var(--size-thread); height: var(--high); background: var(--line); }
  .bend { width: calc(var(--wide) + var(--size-thread)); height: calc(var(--high) + var(--size-thread) / 2); border: 0 solid var(--line); border-width: 0 0 var(--size-thread) var(--size-thread); border-end-start-radius: var(--space-gap); }
  .bend.left { border-width: 0 var(--size-thread) var(--size-thread) 0; border-end-start-radius: 0; border-end-end-radius: var(--space-gap); }
  .drawn > .dot { left: calc(var(--x) - var(--space-nest) / 2); top: calc(var(--y) - var(--space-nest) / 2); width: var(--space-nest); height: var(--space-nest); border: var(--size-line) solid var(--line); border-radius: var(--radius-round); background: var(--colour); }
  .drawn > .dot.ahead { --line: color-mix(in srgb, var(--colour) var(--opacity-off), var(--canvas)); background: var(--canvas); }
</style>
