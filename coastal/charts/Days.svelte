<!-- Time as something to flick. The chosen day stands in the middle, what was runs off to the left and what is coming to the right. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Text from '../elements/Text.svelte';
  import { handSpeed } from '../materials/hand';
  import { useLink } from '../materials/linked.svelte';
  import { createSpring, springSet, springTo, stepSpring } from '../materials/liquid-glass/vendor';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import { springOf } from '../tokens/motion';
  import { weekday, type ChartDay } from './data';
  let { days, at = $bindable(), label }: {
    /** Without gaps, in order. */
    days: ChartDay[];
    /** The day in the middle, by its `at`. */
    at: number;
    /** For a screen reader. */
    label: string;
  } = $props();
  const link = useLink(), spring = createSpring(untrack(() => at)), hand = handSpeed();
  /** Where the middle is now, between two days while it moves. */
  let now = $state(untrack(() => at)), wide = $state(0), card = $state(0), held: { x: number; from: number; far: number } | undefined, stop = () => {};
  const first = $derived(days[0].at), last = $derived(days.at(-1)!.at), within = (to: number) => Math.min(last, Math.max(first, to));
  // by hand: how far the day beside the chosen one stands off, and each one after it, as shares of a page
  const beside = $derived(card * 0.74), further = $derived(card * 0.34);
  const go = (to: number, speed?: number) => {
    stop();
    if (link.still) { springSet(spring, to); now = to; return; }
    springTo(spring, to, springOf('push'), speed);
    stop = link.run((dt) => { const on = stepSpring(spring, dt); now = spring.value; return on; });
  };
  $effect(() => { const to = at; untrack(() => { if (!held && to !== spring.target) go(to); }); });
  $effect(() => () => stop());
  // by hand: a page beside the chosen one is turned away by 54 of 360 degrees
  const place = (off: number) => { const near = Math.min(1, Math.abs(off)), side = Math.sign(off); return { x: side * (near * beside + Math.max(0, Math.abs(off) - 1) * further), turn: (-side * near * 54) / 360, back: near }; };
  const shown = $derived(further ? days.filter((day) => Math.abs(day.at - now) < wide / 2 / further + 1) : []);
  // by hand: a page is three quarters as wide as it is high
  const measure: Attachment<HTMLElement> = (node) => resized(() => { wide = node.clientWidth; card = node.clientHeight * 0.75; }, node);
  const drag: Attachment<HTMLElement> = (node) => {
    const abort = new AbortController(), { signal } = abort;
    node.addEventListener('pointerdown', (event) => { if (event.button || !event.isPrimary) return; stop(); hand.letGo(); held = { x: event.clientX, from: now, far: 0 }; node.setPointerCapture(event.pointerId); }, { signal });
    node.addEventListener('pointermove', (event) => {
      if (!held) return;
      const by = event.clientX - held.x;
      held.far = Math.max(held.far, Math.abs(by));
      // by hand: how far past the first and the last day a hand can pull, in days
      now = Math.min(last + 0.4, Math.max(first - 0.4, held.from - by / beside));
      springSet(spring, now); hand.at(now, event.timeStamp);
      at = within(Math.round(now));
    }, { signal });
    for (const name of ['pointerup', 'pointercancel'] as const) node.addEventListener(name, (event) => {
      if (!held) return;
      const { far } = held, speed = hand.speed(event.timeStamp);
      held = undefined;
      // A press goes to the day under it, a flick as far as it was thrown.
      const x = event.clientX - node.getBoundingClientRect().left - wide / 2, pressed = Math.abs(x) < card / 2 ? 0 : Math.sign(x) * (1 + Math.max(0, Math.round((Math.abs(x) - beside) / further)));
      // by hand: under 6 px it was a press, and a flick goes on for 0.18 s at the speed it had
      const to = within(name === 'pointercancel' ? Math.round(now) : far < 6 ? Math.round(now) + pressed : Math.round(now + speed * 0.18));
      // by hand: the same 6 px
      at = to; go(to, far < 6 ? undefined : speed);
    }, { signal });
    return () => abort.abort();
  };
  function keys(event: KeyboardEvent) {
    // by hand: a week and a month, in days
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -30, PageDown: 30 }[event.key];
    if (!step) return;
    event.preventDefault();
    at = within(at + step);
  }
  const chosen = $derived(days[at - first]);
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="days" role="slider" tabindex="0" aria-label={label} aria-valuemin={first} aria-valuemax={last} aria-valuenow={at} aria-valuetext={`${chosen.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}, ${chosen.things.map(({ name }) => name).join(', ') || 'nothing on'}`} onkeydown={keys} {@attach measure} {@attach drag}>
  {#each shown as { at: one, date, when, things } (one)}{@const { x, turn, back } = place(one - now)}
    <div class="day" data-corner style:--x={`${x.toFixed(2)}px`} style:--turn={`${turn.toFixed(4)}turn`} style:--back={back.toFixed(3)}>
      {#if things[0]}<span class="art" class:waits={when === 'ahead'}><img src={things[0].art} alt="" draggable="false" /></span><Shade edge="top" />{/if}
      <span class="date" class:right={one > now}><Text role="long">{date.getDate()}</Text><Text role="small">{weekday(date)}</Text></span>
      <span class="dark"></span>
    </div>
  {/each}
</div>

<style>
  /* by hand: far enough away that a turned page does not look bent */
  .days { position: relative; height: var(--size-card); overflow: clip; perspective: calc(3 * var(--size-panel)); transform-style: preserve-3d; touch-action: pan-y; cursor: grab; user-select: none; -webkit-user-select: none; pointer-events: auto; }
  .days:active { cursor: grabbing; }
  /* by hand: a page is three quarters as wide as it is high, and half of that stands left of the middle */
  .day { --x: 0px; --turn: 0turn; --back: 0; --corner: var(--radius); --side: var(--size-panel); position: absolute; top: 0; left: calc(100% / 2 - var(--size-card) * 0.375); width: calc(var(--size-card) * 0.75); height: 100%; overflow: clip; background: var(--canvas); transform: translate3d(var(--x), 0, calc(var(--back) * var(--size-panel) / -3)) rotateY(var(--turn)); pointer-events: none; }
  .art { position: absolute; inset: 0; }
  .waits { inset: calc(var(--size-control) + var(--space-gap)) var(--space-section) var(--space-gap); border-radius: var(--corner); overflow: clip; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .day::before { content: ''; position: absolute; inset: 0; background: var(--fill-quiet); }
  .date { position: absolute; inset: var(--space-gap) var(--space-gap) auto; display: flex; align-items: center; justify-content: space-between; }
  .right { flex-direction: row-reverse; }
  /* What is not in the middle stands in the dark, and never lets on what is behind it. */
  .dark { position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc(var(--back) * var(--opacity-shade)), transparent); }
</style>
