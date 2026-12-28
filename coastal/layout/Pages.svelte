<!--
  One page after the other, as layers: the next one comes up over the one before, which steps back, and going back takes it away again.
  The one that leaves stays as it was and as far down as it was until it is out of sight. With less movement the one goes out of focus while the other comes into it.
-->
<script lang="ts">
  import { onDestroy, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { inFocus, springClock, useLink } from '../materials/linked.svelte';
  import { turned } from '../materials/turned';
  import type { Turned } from './pages';
  let { id, turn, children }: {
    /** Which page it is. Another one turns, the same one only changes. */
    id: string;
    /** How the page that is there now came about, asked once for each that comes. Without it every page comes up. */
    turn?: () => Turned;
    /** The page. */
    children: Snippet;
  } = $props();
  const link = useLink();
  let last: HTMLElement | undefined, top = 0, end = () => {}, short = () => {};
  // Before the next one is there, or the page is shorter by then and has moved.
  $effect.pre(() => { void id; top = scrollY; });

  // by hand: how far the one under it steps back, how much of it still shows, and how soon the one over it has its corners
  const BACK = 0.07, LEFT = 0.3, ROUND = 8;
  /** Lets the one that left go. Svelte keeps it for as long as it has something running. */
  const free = (node: HTMLElement) => { node.style.visibility = 'hidden'; for (const one of node.getAnimations()) one.finish(); };
  // by hand: longer than any page takes, for a tab that is out of sight and draws nothing, and than a page takes to be as long as it was
  const MOST = 4000;
  const stays = (_: Element) => ({ duration: MOST });
  /** Keeps a page as long as it was while what is on it comes in, bit by bit. */
  function long(page: HTMLElement, high: number) {
    const free = () => { clearTimeout(timer); for (const name of ['min-height', 'overflow-anchor']) page.style.removeProperty(name); }, timer = setTimeout(free, MOST);
    page.style.minHeight = `${high}px`;
    // Or the browser follows what was there first to wherever that goes.
    page.style.overflowAnchor = 'none';
    return free;
  }

  /** Moves the one and the other until both are where they belong. Gives back how to be there at once. */
  function go(from: HTMLElement, to: HTMLElement, left: number, { back, side, down }: Turned) {
    const calm = link.still, clock = springClock(calm ? 'refocus' : 'push'), upper = back ? from : to, lower = back ? to : from;
    from.dataset.leaves = '';
    (from.firstElementChild as HTMLElement).style.top = `${-left}px`;
    if (down) short = long(to, down + innerHeight);
    // Glass on the one never shows the glass of the other.
    from.dataset.lgSheet = 'leaves'; to.dataset.lgSheet = 'comes';
    if (!calm) upper.dataset.over = '';
    const parts = calm ? [from, to].map((node, i) => inFocus.start(node, 1 - i, undefined)) : [];
    const write = () => {
      const share = clock.value, away = back ? share : 1 - share;
      if (calm) { inFocus.between(from, 1 - share, parts[0]); inFocus.between(to, share, parts[1]); return; }
      const y = side === 'down' ? away * innerHeight : 0;
      upper.style.translate = y ? `0 ${y.toFixed(2)}px` : `${((side === 'left' ? -away : away) * 100).toFixed(3)}%`;
      upper.style.borderRadius = `calc(var(--radius) * ${Math.max(0, Math.min(1, away * ROUND)).toFixed(3)})`;
      turned(upper, y);
      // It steps back from the top of the screen, however far down it is.
      lower.style.transformOrigin = `50% ${back ? scrollY : 0}px`;
      lower.style.scale = (1 - BACK * (1 - away)).toFixed(4);
      lower.style.opacity = Math.min(1, LEFT + (1 - LEFT) * away).toFixed(4);
    };
    let over = false;
    const rest = () => {
      if (over) return;
      over = true;
      stop(); free(from); turned(upper);
      if (calm) inFocus.rest!(parts[1]);
      for (const name of ['translate', 'border-radius', 'transform-origin', 'scale', 'opacity']) to.style.removeProperty(name);
      delete to.dataset.lgSheet; delete to.dataset.over;
    };
    clock.to(1, to);
    write();
    const stop = link.run((dt) => { const on = clock.step(dt); if (on) write(); else rest(); return on; });
    return rest;
  }
  const comes: Attachment<HTMLElement> = (node) => untrack(() => {
    const from = last;
    last = node;
    end(); short();
    end = from?.isConnected ? go(from, node, top, turn?.() ?? { back: false, side: 'down' }) : () => {};
  });
  onDestroy(() => { end(); short(); });
</script>

<div class="pages">{#key id}<div class="page" {@attach comes} out:stays><div class="in">{@render children()}</div></div>{/key}</div>

<style>
  /* Nothing in it stands over what is beside it, and a page that comes from the side makes nothing wider. */
  .pages { display: grid; grid-template-columns: minmax(0, 1fr); overflow-x: clip; isolation: isolate; }
  .page { grid-area: 1 / 1; min-width: 0; }
  .page:global([data-leaves]) { position: fixed; inset: 0; overflow: clip; pointer-events: none; }
  .page:global([data-leaves]) > .in { position: absolute; inset-inline: 0; }
  .page:global([data-over]) { position: relative; z-index: 1; overflow: clip; background: var(--canvas); }
  .page:global([data-over][data-leaves]) { position: fixed; }
</style>
