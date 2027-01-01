<!--
  Whole pages on cards over the page, one in the middle and the ones before and after it at its sides. It opens out of what was pressed, a swipe or an arrow key brings the next one, and it goes back to where that one stands on the page.
  What is on a card is any `Page`, which takes its size from the card and scrolls in it.
-->
<script lang="ts">
  import { onMount, tick, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import { frames, useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import { useDialogs } from './dialogs.svelte';
  import { handKeys } from './keyboard';
  import { useAnyMenu } from './menus.svelte';
  import { provideWithin } from './within';
  let { label, count, at = $bindable(0), open, covered = false, from, ongone, onclose, children }: {
    /** What all of them belong to, for a screen reader. */
    label: string;
    /** How many there are. Only the one in the middle and those beside it are drawn. */
    count: number;
    /** The one in the middle, counted from 0. A swipe changes it too. */
    at?: number;
    /** While it goes back it is still drawn, until `ongone`. */
    open: boolean;
    /** Something else has the whole screen, over all of this. */
    covered?: boolean;
    /** Where the one in the middle stands on the page, asked when it opens and when it goes back. Without it, it comes and goes in place. */
    from?: () => Element | undefined;
    ongone?: () => void;
    /** Someone wants the page back: with the button, with Escape or with a press beside the cards. */
    onclose: () => void;
    /** Draws one, and hears whether it is the one in the middle. The others are only to look at. */
    children: Snippet<[at: number, front: boolean]>;
  } = $props();
  const { share, fade, focus, scroll } = useMotion(), dialogs = useDialogs(), menu = useAnyMenu();
  provideWithin(() => front(at));
  let line = $state<HTMLElement>(), shown = $state(false), there = $state(false), begun = false;

  // Where it comes from and goes back to, if that is in sight.
  type Box = { left: number; top: number; width: number; height: number };
  let away = $state.raw<Box>(), whole: Box | undefined;
  const slot = (i: number) => line?.children[i] as HTMLElement | undefined;
  const front = (i: number) => slot(i)?.querySelector<HTMLElement>('[data-sheet]') ?? undefined;
  function measure() {
    const box = from?.()?.getBoundingClientRect(), seen = box && box.width > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
    whole = slot(at)?.getBoundingClientRect(); away = seen ? box : undefined;
  }
  function place(out: number) {
    // Not the place it stands in: a browser goes by where that is, and would settle the row elsewhere.
    const node = slot(untrack(() => at))?.querySelector<HTMLElement>('.card');
    if (!node) return;
    there = shown && open && out > 0.99; // by hand: as good as still
    if (!away || !whole || there) { for (const name of ['transform', 'transform-origin', 'clip-path']) node.style.removeProperty(name); return; }
    const small = away.width / whole.width, rest = 1 - out;
    node.style.transformOrigin = '0 0';
    node.style.transform = `translate(${((away.left - whole.left) * rest).toFixed(2)}px, ${((away.top - whole.top) * rest).toFixed(2)}px) scale(${(1 + (small - 1) * rest).toFixed(4)})`;
    // Only as much of it as there is on the page.
    node.style.clipPath = `inset(0 0 ${Math.max(0, (whole.height - away.height / small) * rest).toFixed(2)}px round var(--radius))`;
  }
  $effect.pre(() => { if (!open && begun) untrack(measure); });
  onMount(() => {
    const before = document.activeElement as HTMLElement | null;
    line!.scrollLeft = at * step();
    measure(); place(0);
    // Making a whole page takes a moment, and the way out of what was pressed would be over before it is seen.
    let drawn = 0;
    const stopped = frames(() => { if (++drawn < 2) return true; if (open) shown = begun = true; else ongone?.(); return false; });
    return () => { stopped(); handKeys(() => before ?? undefined); };
  });

  /** From one to the next, in px. */
  const step = () => { const one = slot(0); return one ? one.offsetWidth + parseFloat(getComputedStyle(line!).columnGap) : 1; };
  /** The one it is on its way to by itself. */
  let goes: number | undefined, stop = () => {};
  const go = (to: number) => { stop(); goes = to; stop = scroll(line!, to * step() - line!.scrollLeft, () => { goes = undefined; }); };
  /** What it was told last. Another one from outside is gone to. */
  let last = untrack(() => at);
  const turn = (to: number) => { last = at = to; };
  $effect(() => { const to = at; if (to !== last) { last = to; untrack(() => { if (line) go(to); }); } });
  const reads = () => { if (!line || !open) return; const now = Math.max(0, Math.min(count - 1, Math.round(line.scrollLeft / step()))); if (goes === undefined ? now !== at : now === goes && now !== at) turn(now); };
  const stays: Attachment<HTMLElement> = (node) => { const off = resized(() => { if (begun && goes === undefined) node.scrollLeft = untrack(() => at) * step(); }, node); return () => { off(); stop(); }; };
  // Whoever goes on with the keys is on the next one then.
  $effect(() => { const to = at; if (!shown || covered || !open) return; void tick().then(() => { const has = document.activeElement; if (!has || has === document.body || has.closest('[inert]')) front(to)?.focus({ preventScroll: true }); }); });

  const press = (event: MouseEvent) => {
    const to = [...line!.children].findIndex((one) => one.contains(event.target as Node));
    if (to < 0) onclose(); else if (to !== at) { turn(to); go(to); }
  };
  const key = (event: KeyboardEvent) => { if (event.key !== 'Escape' || event.defaultPrevented || covered || !open || dialogs?.top || menu()) return; event.preventDefault(); onclose(); };
</script>

<svelte:window onkeydown={key} />
<div class="sheets" class:open inert={!open || covered} role="dialog" aria-modal="true" aria-label={label} {@attach share('--out', () => shown && open, 'carry', { hear: (out) => place(out), gone: () => { if (begun && !open) ongone?.(); } })}>
  <!-- Darker than behind a dialog: what is left of the page is narrow strips, and words in those would only be in the way. -->
  <div class="behind" {@attach fade(() => shown && open, 'push')}><Plane past><Shade /><Shade /></Plane></div>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (Escape and the arrows do the same) -->
  <div class="line" bind:this={line} onclick={press} onscroll={reads} {@attach stays}>
    {#each { length: count }, i (i)}
      <!-- Those at the sides come once the one in the middle is there. Each page is on a sheet of its own, or all glass on it would see the page under it. -->
      <div class="slot">{#if i === at || (Math.abs(i - at) === 1 && (there || !open))}<div class="card" {@attach share('--back', () => i !== at, 'push')} {@attach fade(() => (i === at && !!away) || (shown && open), 'push')}><Plane>
        <!-- Apart from the page, so that it goes with the rest: a card with blur on it is let through part by part. -->
        <div class="ground" data-corner></div>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
        <div class="page" data-sheet data-corner tabindex="-1" role="group" aria-label={label} inert={i !== at}>{@render children(i, i === at)}</div>
      </Plane></div>{/if}</div>
    {/each}
  </div>
  <Plane><div class="corner" {@attach focus(() => shown && open && !covered)}><Button bare material="clear" icon="down" label="Back to the page" onclick={onclose} /></div></Plane>
</div>

<style>
  .sheets { container-type: inline-size; position: absolute; inset: 0; }
  .behind { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .open > .line { pointer-events: auto; }
  /* As wide as leaves an edge of the ones beside it in sight, and clear of what stands at the top and the foot of the screen. */
  .line {
    --wide: min(100cqw - 2 * (var(--space-edge) + var(--space-gap)), var(--width-wide) + var(--size-panel));
    position: absolute;
    inset: 0;
    display: flex;
    gap: var(--space-gap);
    padding-block: calc(var(--space-edge) + var(--size-control) + var(--space-gap) + var(--outer-head, 0px)) calc(var(--space-edge) + var(--size-control) + var(--space-gap) + var(--outer-foot, 0px));
    padding-inline: calc((100cqw - var(--wide)) / 2);
    scroll-padding-inline: calc((100cqw - var(--wide)) / 2);
    scroll-snap-type: x mandatory;
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior: contain;
    scrollbar-width: none;
  }
  .slot { position: relative; flex: none; width: var(--wide); scroll-snap-align: start; scroll-snap-stop: always; }
  .card { --back: 0; --outer-head: 0px; --outer-foot: 0px; position: absolute; inset: 0; scale: calc(1 - var(--back) * 0.06); opacity: 0; visibility: hidden; } /* by hand: a little further away */
  .ground { --corner: var(--radius); position: absolute; inset: 0; background: var(--canvas); }
  /* Sideways it hands a finger on to the cards. */
  .page { --corner: var(--radius); --side: var(--width-wide); container-type: size; position: absolute; inset: 0; overflow: hidden auto; overscroll-behavior-y: contain; scrollbar-width: none; pointer-events: auto; outline: none; }
  .corner { position: absolute; top: calc(var(--space-edge) + var(--outer-head, 0px)); left: var(--space-edge); pointer-events: auto; opacity: 0; visibility: hidden; }
</style>
