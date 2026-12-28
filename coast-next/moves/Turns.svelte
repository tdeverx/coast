<!-- One page gives way to the next, in the way that is being tried. The one that leaves stays as far down as it was, and those on the way back are kept, so going back finds everything where it stood. -->
<script lang="ts">
  import { flushSync, onDestroy, untrack, type Snippet } from 'svelte';
  import { useLink } from '../../coastal/materials/linked.svelte';
  import { useCore, type At } from '../core/core.svelte';
  import { going } from './going.svelte';
  import Kept from './Kept.svelte';
  import { turn, type Pressed } from './moves';
  let { children }: { children: Snippet<[At]> } = $props();
  const core = useCore(), link = useLink();
  /** by hand: how many pages back are kept as they were. Older ones are made again. */
  const MOST = 3;
  type Slot = { at: At; top: number; as: 'here' | 'leaves' | 'kept'; pressed?: Pressed };
  let slots = $state.raw<Slot[]>([{ at: untrack(() => core.at), top: 0, as: 'here' }]);
  const nodes = new Map<number, HTMLElement>();
  let over = $state<HTMLElement>(), end = () => {};
  const now = $derived(core.at.visit!);
  const hold = (id: number) => (node: HTMLElement) => { nodes.set(id, node); return () => { nodes.delete(id); }; };
  const settle = () => { const back = core.trail.map(({ visit }) => visit).slice(-MOST); slots = slots.filter((slot) => slot.as === 'here' || back.includes(slot.at.visit)).map((slot) => (slot.as === 'leaves' ? { ...slot, as: 'kept' } : slot)); };
  // Only in layers does a page leave the way it came, and with less movement none goes anywhere.
  $effect.pre(() => { core.lies = going.way.id === 'layers' && !going.calm && !link.still; });
  let last = untrack(() => now);
  $effect.pre(() => {
    const id = now;
    untrack(() => {
      if (id === last) return;
      end();
      const top = scrollY, from = last, { went, heads, at } = core, pressed = going.pressed;
      last = id;
      const old = slots.find((slot) => slot.at.visit === id), leaving = slots.find((slot) => slot.at.visit === from)!;
      const mine: Pressed | undefined = went === 'back' ? old?.pressed : pressed;
      slots = [...slots.filter((slot) => slot !== old && slot !== leaving), { ...leaving, at: leaving.at, top, as: 'leaves', pressed }, old ? { ...old, as: 'here' } : { at, top: 0, as: 'here' }];
      going.busy = true;
      queueMicrotask(() => {
        flushSync();
        const a = nodes.get(from), b = nodes.get(id);
        scrollTo({ top: old?.top ?? 0, behavior: 'instant' });
        const done = () => { going.busy = false; settle(); };
        if (!a || !b || going.still || !over) return done();
        end = turn(link, { way: going.way.id, went, heads, came: leaving.at.came, from: a, to: b, pressed: mine, over, calm: going.calm || link.still }, going.pace, done);
      });
    });
  });
  onDestroy(() => end());
</script>

<div class="turns">
  {#each slots as slot (slot.at.visit)}{@const id = slot.at.visit!}<div class="page {slot.as}" inert={slot.as !== 'here'} {@attach hold(id)}>
    <div class="in" style:top={slot.as === 'here' ? undefined : `${-slot.top}px`}><Kept here={() => now === id}>{@render children(now === id ? core.at : slot.at)}</Kept></div>
  </div>{/each}
  <div class="over" bind:this={over}></div>
</div>

<style>
  .turns { display: grid; grid-template-columns: minmax(0, 1fr); overflow-x: clip; }
  .page { grid-area: 1 / 1; min-width: 0; position: relative; }
  .leaves, .kept { position: fixed; inset: 0; overflow: clip; pointer-events: none; }
  /* Out of sight, so nothing in it plays or is drawn, but how far each row was scrolled stays. */
  .kept { visibility: hidden; translate: 0 -300vh; }
  .in { position: relative; }
  .leaves > .in, .kept > .in { position: absolute; inset-inline: 0; }
  .over { position: fixed; inset: 0; pointer-events: none; z-index: 2; }
</style>
