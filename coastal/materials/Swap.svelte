<!--
  One thing gives way to the next in the same place: the old one goes out of focus while the new one comes into it.
  It is the only way what stands in glass changes. The glass itself never blurs or fades, it only takes the next shape.
-->
<script lang="ts" generics="T extends string | number | boolean | object">
  import { tick, untrack, type Snippet } from 'svelte';
  import { useMotion } from './linked.svelte';
  import { useRoom } from './room';
  import { resized } from './resized';
  import { together } from './together';
  const room = useRoom();
  let { what, id, by = 'focus', fit, shareWidth = false, stands, said = false, children }: {
    /** What is handed to `children`. Without it there is nothing. */
    what: T | undefined;
    /** Which one it is. Another one swaps, the same one only changes. A word or a number is its own, a thing needs one. */
    id?: string;
    /** Comes into focus, on refocus, and in a surface on push, in unison with the glass. Or fades, on refocus. In glass it is always focus. Fade is for a picture under glass, which cannot see a blur. Push is for a page: the next one slides in over the one before, and an `id` it came past goes back the way it came. */
    by?: 'focus' | 'fade' | 'push';
    /** As big as what is in it, and it goes to the next size the way glass splits and joins. The glass round it goes along. In a surface that is a control or a row it does so by itself, and in a panel only its height. `high` does that outside a surface too. */
    fit?: boolean | 'high';
    /** With `fit`, let the contents follow the width in motion, as the buttons in the player do. */
    shareWidth?: boolean;
    /** With `fit`: it stands on its foot, at this side, and grows up from there. For glass at the foot of the screen, so what is in it stays where it is meanwhile. Without it, it hangs from its top left. `beside` holds it at the middle of its right side, for what comes out to the left of something: it keeps its place there and never stretches along. One that leaves stays held where it was. */
    stands?: 'left' | 'middle' | 'right' | 'beside';
    /** Someone who does not see it hears what it says each time that changes. For news they did not ask for, like what went wrong. */
    said?: boolean;
    /** Draws it, and hears whether it is still the one that counts. */
    children: Snippet<[what: T, here: boolean]>;
  } = $props();
  const motion = useMotion();
  const which = $derived(id ?? (what === undefined || typeof what === 'object' ? undefined : String(what)));
  const fits = $derived(fit === undefined ? room?.now === 'fit' : fit === true);
  const tall = $derived(fit === 'high' || (!fits && room?.now === 'fill'));
  let size = $state.raw<{ wide: number; high: number }>();
  /** Only the one that counts says how big it is, not the one that leaves. */
  const measure = (here: () => boolean) => (node: HTMLElement) => {
    if (!(fits || tall) || !here()) return;
    const read = () => {
      // To the part of a px, as words are: a rounded width takes it from the space at their end. Not the box on the screen, which a press stretches.
      const box = getComputedStyle(node), wide = fits ? parseFloat(box.width) || 0 : 0, high = parseFloat(box.height) || 0;
      if (wide !== size?.wide || high !== size.high) size = { wide, high };
    };
    const leave = together(node, read), stop = resized(read, node);
    return () => { leave(); stop(); };
  };
  // A panel with nothing in it closes. In a control or a row the last size stays, for glass that flows back into its neighbour.
  $effect(() => { if (tall && which === undefined) size = { wide: 0, high: 0 }; });
  // Two places that take turns, so the one that leaves keeps what it said until it is out of sight.
  let slots = $state.raw<{ what?: T; here: boolean; under?: boolean; back?: boolean; stands?: typeof stands }[]>([{ here: false }, { here: false }]);
  /** The pages on the way to this one. Another one goes further in, one of these goes back. */
  let trail: string[] = [];
  /** Which of the two has begun to come. One that was replaced before that has nothing to go out of, so nothing would clear it. */
  const shown = [false, false];
  let turn = 0, last: string | undefined, element = $state<HTMLDivElement>();

  /** Out of sight there is nothing left of it, so it takes no room and does no work. */
  const clear = (i: number) => untrack(() => { if (!slots[i].here) { shown[i] = false; slots = slots.with(i, { here: false }); } });

  const comes = (i: number) => {
    const here = () => { const now = slots[i].here; if (now) shown[i] = true; return now; }, gone = () => clear(i);
    if (by === 'push') return motion.page(() => (here() ? 0 : slots[i].under ? -1 : 1), gone, () => !!slots[i].back);
    return by === 'fade' ? motion.fade(here, 'refocus', { gone }) : motion.focus(here, room ? 'push' : 'refocus', { gone });
  };

  $effect.pre(() => {
    const next = which, item = what, held = stands;
    untrack(() => {
      const swaps = next !== last, had = swaps && !!element?.contains(document.activeElement);
      if (swaps && next !== undefined) turn = 1 - turn;
      last = next;
      const mine = turn, on = next === undefined ? -1 : trail.indexOf(next), back = swaps && on >= 0;
      if (swaps) trail = next === undefined ? [] : back ? trail.slice(0, on + 1) : [...trail, next];
      // The one that has left already stays as it is, or every word that changes would touch both.
      slots = slots.map((slot, i) => (i !== mine ? (slot.here && !shown[i] ? { here: false } : slot.here ? { ...slot, here: false, under: !back && (slot.under || next !== undefined) } : slot) : next === undefined ? { ...slot, here: false } : { what: item, here: true, back, stands: held }));
      // Whoever got here with the keyboard stays here.
      if (had && next !== undefined) void tick().then(() => element?.children[mine].querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true }));
    });
  });
</script>

<div class="swap" role={said ? 'status' : undefined} class:fit={fits} class:shareWidth class:tall bind:this={element} {@attach motion.size(() => size)}>
  {#each slots as slot, i (i)}{@const there = slot.here}<div class="slot" data-stands={there ? stands : slot.stands} inert={!there} {@attach measure(() => slot.here)} {@attach comes(i)}>{#if slot.what !== undefined}{@render children(slot.what, slot.here)}{/if}</div>{/each}
</div>

<style>
  .swap { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); width: 100%; height: 100%; }
  .fit { --own-wide: 0px; --own-high: 0px; position: relative; display: block; width: var(--own-wide); height: var(--own-high); }
  .fit.shareWidth { --wide: var(--own-wide); }
  .fit > .slot { position: absolute; inset: 0 auto auto 0; width: max-content; }
  .fit > .slot[data-stands] { inset: auto auto 0 0; transform-origin: 0 100%; }
  .fit > .slot[data-stands='right'] { inset: auto 0 0 auto; transform-origin: 100% 100%; }
  .fit > .slot[data-stands='middle'] { left: calc(100% / 2); translate: calc(-100% / 2); transform-origin: bottom; }
  .fit > .slot[data-stands='beside'] { inset: calc(100% / 2) 0 auto auto; translate: 0 calc(-100% / 2); transform-origin: right; }
  .tall { --own-high: 0px; position: relative; display: block; height: var(--own-high); }
  .tall > .slot { position: absolute; inset: 0 0 auto; }
  /* It stretches with its glass, from the corner it is held at. */
  .slot { grid-area: 1 / 1; min-width: 0; transform-origin: 0 0; opacity: 0; visibility: hidden; }
</style>
