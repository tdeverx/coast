<!-- One thing out of a few, on the whole of its picture. Push it aside and the next one was beside it all along. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { handSpeed } from '../materials/hand';
  import { useLink } from '../materials/linked.svelte';
  import { createSpring, springSet, springTo, stepSpring } from '../materials/liquid-glass/vendor';
  import Shade from '../materials/Shade.svelte';
  import { springOf } from '../tokens/motion';
  import type { ChartThing } from './data';
  let { things, at = $bindable(0), label, turns = false }: {
    /** In the order they come up. */
    things: ChartThing[];
    /** Which of them is in sight, counted from 0. */
    at?: number;
    /** For a screen reader. */
    label: string;
    /** It can be pushed aside, and the arrow keys go through them. Leave it out in a `Widget` that is pressed as a whole. */
    turns?: boolean;
  } = $props();
  const link = useLink(), spring = createSpring(untrack(() => at)), hand = handSpeed();
  /** Where it is now, between two of them while it moves. */
  let now = $state(untrack(() => at)), wide = 1, held: { x: number; from: number; far: number } | undefined, stop = () => {};
  const last = $derived(things.length - 1), within = (to: number) => Math.min(last, Math.max(0, to));
  const go = (to: number, speed?: number) => {
    stop();
    if (link.still) { springSet(spring, to); now = to; return; }
    springTo(spring, to, springOf('push'), speed);
    stop = link.run((dt) => { const on = stepSpring(spring, dt); now = spring.value; return on; });
  };
  $effect(() => { const to = at; untrack(() => { if (!held && to !== spring.target) go(to); }); });
  $effect(() => () => stop());
  /** The one after it, and after the last the first again. */
  export function next() { at = at >= last ? 0 : at + 1; }
  const drag: Attachment<HTMLElement> = (node) => {
    if (!turns) return;
    const abort = new AbortController(), { signal } = abort;
    node.addEventListener('pointerdown', (event) => { if (event.button || !event.isPrimary) return; stop(); hand.letGo(); wide = node.clientWidth || 1; held = { x: event.clientX, from: now, far: 0 }; node.setPointerCapture(event.pointerId); }, { signal });
    node.addEventListener('pointermove', (event) => {
      if (!held) return;
      const by = event.clientX - held.x;
      held.far = Math.max(held.far, Math.abs(by));
      // by hand: how far past the first and the last a hand can pull, in pictures
      now = Math.min(last + 0.3, Math.max(-0.3, held.from - by / wide));
      springSet(spring, now); hand.at(now, event.timeStamp);
    }, { signal });
    for (const name of ['pointerup', 'pointercancel'] as const) node.addEventListener(name, (event) => {
      if (!held) return;
      const { far, from } = held, speed = hand.speed(event.timeStamp);
      held = undefined;
      // A press is for the next one, a push goes as far as it was thrown, and never past the one beside it. by hand: under 6 px it was a press, and a flick goes on for 0.18 s at the speed it had
      const to = name === 'pointercancel' ? Math.round(from) : far < 6 ? (Math.round(from) >= last ? 0 : Math.round(from) + 1) : within(Math.min(Math.round(from) + 1, Math.max(Math.round(from) - 1, Math.round(now + speed * 0.18))));
      // by hand: the same 6 px
      at = to; go(to, far < 6 ? undefined : speed);
    }, { signal });
    return () => abort.abort();
  };
  function keys(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault(); event.stopPropagation();
    at = within(at + step);
  }
  const shown = $derived(things.map((thing, i) => ({ thing, i })).filter(({ i }) => Math.abs(i - now) < 1));
  const says = $derived(`${things[at]?.name ?? ''}${things[at]?.line ? `, ${things[at].line}` : ''}`);
  const slides = $derived(turns ? { role: 'slider' as const, tabindex: 0, 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': last, 'aria-valuenow': at, 'aria-valuetext': says } : { role: 'img' as const, 'aria-label': says });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span class="pick" class:turns data-corner {...slides} onkeydown={turns ? keys : undefined} {@attach drag}>
  {#each shown as { thing, i } (thing.id)}<span class="one" style:--off={(i - now).toFixed(4)}><img src={thing.art} alt="" draggable="false" /><Shade edge="top" /><Shade edge="top" /></span>{/each}
</span>

<style>
  .pick { --corner: var(--outer-corner, var(--radius)); --side: var(--size-panel); position: absolute; inset: 0; overflow: clip; background: var(--fill-quiet); }
  .turns { touch-action: pan-y; cursor: grab; user-select: none; -webkit-user-select: none; }
  .turns:active { cursor: grabbing; }
  .one { --off: 0; position: absolute; inset: 0; translate: calc(var(--off) * 100%); pointer-events: none; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
