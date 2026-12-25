<!-- A page a day. Pull it off and it falls away, and the next day was under it all along. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import Text from '../elements/Text.svelte';
  import { useLink } from '../materials/linked.svelte';
  import Shade from '../materials/Shade.svelte';
  import { createSpring, springSet, springTo, stepSpring } from '../materials/liquid-glass/vendor';
  import { resized } from '../materials/resized';
  import { springOf } from '../tokens/motion';
  import { weekday, type ChartDay } from './data';
  let { days, at = $bindable(), label, pulls = false }: {
    /** Without gaps, in order. */
    days: ChartDay[];
    /** The day on top, by its `at`. */
    at: number;
    /** For a screen reader. */
    label: string;
    /** It can be pulled off. Leave it out in a `Widget` that is pressed as a whole. */
    pulls?: boolean;
  } = $props();
  /** Big enough to say what is on that day. */
  let roomy = $state(false);
  // by hand: five controls high, there is room for the picture of the day
  const measure: Attachment<HTMLElement> = (node) => resized(() => { roomy = node.clientHeight >= 5 * parseFloat(getComputedStyle(node).getPropertyValue('--size-control')); }, node);
  const link = useLink(), i = $derived(Math.max(0, days.findIndex((day) => day.at === at))), last = $derived(i >= days.length - 1);
  let falling = $state.raw<{ id: number; day: ChartDay; x: number; y: number; turn: number; back: boolean }[]>([]), made = 0;
  const pulled = { x: createSpring(), y: createSpring() };
  let node: HTMLElement | undefined, stop = () => {}, held: { x: number; y: number; grip: number } | undefined, grip = 0;
  // by hand: how much a page turns with the hand, in degrees for each px
  const turned = () => pulled.x.value * 0.06 + grip * Math.max(0, pulled.y.value) * 0.05;
  const put = (node: HTMLElement, x: number, y: number, turn: number) => { node.style.setProperty('--x', `${x.toFixed(2)}px`); node.style.setProperty('--y', `${y.toFixed(2)}px`); node.style.setProperty('--turn', `${turn.toFixed(2)}deg`); };
  const write = () => { if (node) put(node, pulled.x.value, pulled.y.value, turned()); };
  const drop = (day: ChartDay, back: boolean) => { if (!link.still) falling = [...falling, { id: (made += 1), day, x: pulled.x.value, y: pulled.y.value, turn: turned(), back }]; };
  const flat = () => { stop(); springSet(pulled.x, 0); springSet(pulled.y, 0); write(); };
  /** The next day. */
  export function next() { if (last) return; if (!held && !pulled.y.value) grip = 1; drop(days[i], false); at = days[i + 1].at; flat(); }
  /** The day before comes back up. */
  export function before() { if (!i) return; drop(days[i - 1], true); }
  /** One that fell is out of sight, or one that came back lies on top. */
  const falls = (one: (typeof falling)[number]): Attachment<HTMLElement> => (node) => {
    // by hand: it falls further than it is high, to be out of sight
    const spring = createSpring(), side = one.turn < 0 ? -1 : 1, far = node.offsetHeight * 1.6;
    if (one.back) springSet(spring, 1);
    springTo(spring, one.back ? 0 : 1, springOf(one.back ? 'carry' : 'refocus'));
    // by hand: a little to the side and turning as it falls
    const step = () => { const share = spring.value; put(node, one.x + side * share * far * 0.2, one.y + share * far, one.turn + side * share * 38); node.style.opacity = String(Math.min(1, Math.max(0, (1 - share) * 2))); };
    step();
    return link.run((dt) => { const on = stepSpring(spring, dt); step(); if (!on) { falling = falling.filter(({ id }) => id !== one.id); if (one.back) at = one.day.at; } return on; });
  };
  const hold: Attachment<HTMLElement> = (page) => {
    node = page;
    if (!pulls) return;
    const abort = new AbortController(), { signal } = abort;
    page.addEventListener('pointerdown', (event) => {
      if (event.button || !event.isPrimary) return;
      const { left, width } = page.getBoundingClientRect();
      stop(); grip = ((event.clientX - left) / width - 0.5) * 2; held = { x: event.clientX - pulled.x.value, y: event.clientY - pulled.y.value, grip };
      page.setPointerCapture(event.pointerId);
    }, { signal });
    page.addEventListener('pointermove', (event) => { if (!held) return; springSet(pulled.x, event.clientX - held.x); springSet(pulled.y, event.clientY - held.y); write(); }, { signal });
    for (const name of ['pointerup', 'pointercancel'] as const) page.addEventListener(name, () => {
      if (!held) return;
      // by hand: pulled a quarter of its width, it comes off
      const far = Math.hypot(pulled.x.value, pulled.y.value) > page.offsetWidth / 4;
      if (name === 'pointerup' && far && !last) next();
      else { for (const spring of [pulled.x, pulled.y]) springTo(spring, 0, springOf('carry')); stop = link.run((dt) => { const on = [stepSpring(pulled.x, dt), stepSpring(pulled.y, dt)].some(Boolean); write(); return on; }); }
      held = undefined;
    }, { signal });
    return () => { abort.abort(); stop(); };
  };
  const keys = (event: KeyboardEvent) => { if (/^Arrow(Right|Down)$/.test(event.key)) next(); else if (/^Arrow(Left|Up)$/.test(event.key)) before(); else return; event.preventDefault(); };
  const says = $derived(`${days[i].date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}, ${days[i].things.map(({ name }) => name).join(', ') || 'nothing on'}`);
  const slides = $derived(pulls ? { role: 'slider' as const, tabindex: 0, 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': days.length - 1, 'aria-valuenow': i, 'aria-valuetext': says } : { role: 'img' as const, 'aria-label': says });
</script>

{#snippet page({ date, things }: ChartDay)}
  {#if things[0]}<img src={things[0].art} alt="" draggable="false" /><Shade edge="top" />{#if roomy}<Shade edge="bottom" />{/if}{:else}<span class="empty"></span>{/if}
  <span class="top"><Text role="small">{weekday(date, pulls ? 'long' : 'short')}</Text><Text role="small">{date.toLocaleDateString(undefined, { month: pulls ? 'long' : 'short' })}</Text></span>
  <span class="number"><Text role="hero">{date.getDate()}</Text></span>
  {#if roomy && things[0]}<span class="foot"><Text lines={1}>{things[0].name}</Text>{#if things[0].line}<Text role="small" quiet lines={1}>{things[0].line}</Text>{/if}</span>{/if}
{/snippet}

<span class="sheet" {@attach measure}>
  <span class="under" data-corner></span><span class="under second" data-corner></span>
  {#if !last}<span class="page" data-corner aria-hidden="true">{@render page(days[i + 1])}</span>{/if}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <span class="page top-page" class:pulls data-corner {...slides} onkeydown={pulls ? keys : undefined} {@attach hold}>{@render page(days[i])}</span>
  {#each falling as one (one.id)}<span class="page falling" data-corner aria-hidden="true" {@attach falls(one)}>{@render page(one.day)}</span>{/each}
</span>

<style>
  /* A pad, so upright: as high as its room, less what the pages under it need at the foot, and no wider than a poster. In a room narrower than that it fills it. */
  .sheet { position: absolute; inset: 0 auto var(--space-nest) calc(100% / 2); translate: calc(-100% / 2); max-width: 100%; aspect-ratio: var(--shape-poster); color: var(--ink); }
  .page { --x: 0px; --y: 0px; --turn: 0turn; --corner: var(--outer-corner, var(--radius)); --side: var(--size-control); position: absolute; inset: 0; overflow: clip; background: var(--canvas); translate: var(--x) var(--y); rotate: var(--turn); transform-origin: top; }
  .under { --corner: var(--outer-corner, var(--radius)); --side: var(--size-control); position: absolute; inset: var(--space-gap) var(--space-tight) calc(-1 * var(--space-tight)); background: var(--fill-quiet); }
  .second { inset: var(--space-gap) var(--space-nest) calc(-1 * var(--space-nest)); }
  .pulls { touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none; }
  .pulls:active { cursor: grabbing; }
  .falling { pointer-events: none; }
  img, .empty { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .empty { background: var(--fill-quiet); }
  .top { position: absolute; inset: var(--space-gap) var(--space-gap) auto; display: flex; justify-content: space-between; }
  .number { position: absolute; inset: 0; display: grid; place-items: center; }
  .foot { position: absolute; inset: auto var(--space-gap) var(--space-gap); display: grid; }
</style>
