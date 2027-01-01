<!--
  One page after the other, as layers: the next one comes up over the one before, which steps back, and going back takes it away again.
  The one that leaves stays as it was and as far down as it was until it is out of sight, and where it is while the next one has nothing to show yet. With less movement the one goes out of focus while the other comes into it.
-->
<script lang="ts">
  import { onDestroy, tick, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { inFocus, springClock, useLink } from '../materials/linked.svelte';
  import { turned } from '../materials/turned';
  import type { Turned } from './pages';
  let { id, turn, empty, children }: {
    /** Which page it is. Another one turns, the same one only changes. */
    id: string;
    /** How the page that is there now came about, asked once for each that comes. Without it every page comes up. */
    turn?: () => Turned;
    /** Whether the page that comes has nothing to show yet. The one before stays for that long, but not for ever. */
    empty?: () => boolean;
    /** The page. */
    children: Snippet;
  } = $props();
  const link = useLink();
  // Each that comes is made anew. By its name alone Svelte would bring back the one that is still on its way out, which has been told to leave by then.
  const name = $derived(id), one = $derived({ name });
  let last: HTMLElement | undefined, top = 0, end = () => {}, short = () => {};
  // Before the next one is there, or the page is shorter by then and has moved.
  $effect.pre(() => { void id; top = scrollY; });

  // by hand: how far the one under it steps back, how much of it still shows, and how soon the one over it has its corners
  const BACK = 0.07, LEFT = 0.3, ROUND = 8;
  // by hand: as long as a press may take before it has to be seen that something comes, even if that is an empty page
  const HOLDS = 600;
  /** The page that is still there, and how far down it was, while the next one has nothing to show. `drop` forgets that next one. */
  let held: { from: HTMLElement; left: number; back: boolean; drop: () => void } | undefined;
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
      over = true; held = undefined;
      stop(); free(from); turned(upper);
      if (calm) inFocus.rest!(parts[1]);
      for (const name of ['translate', 'border-radius', 'transform-origin', 'scale', 'opacity']) to.style.removeProperty(name);
      delete to.dataset.lgSheet; delete to.dataset.over;
    };
    clock.to(1, to);
    write();
    const until = performance.now() + HOLDS;
    held = { from, left, back, drop: () => {
      over = true; held = undefined;
      stop(); to.dataset.leaves = ''; delete from.dataset.over; free(to);
      // It only begins to leave once the next one is there.
      void tick().then(() => free(to));
    } };
    const stop = link.run((dt) => { if (held && empty?.() && performance.now() < until) return true; held = undefined; const on = clock.step(dt); if (on) write(); else rest(); return on; });
    return rest;
  }
  const comes: Attachment<HTMLElement> = (node) => untrack(() => {
    const was = held, from = was?.from ?? last, left = was?.left ?? top;
    last = node;
    // One that nobody has seen yet makes way unseen.
    if (was) was.drop(); else end();
    short(); end = () => {};
    if (!from?.isConnected) return;
    const how = turn?.() ?? { back: false, side: 'down' as const };
    // Back from a page that never came: this is the one that is still there.
    if (was && how.back && !was.back) free(from); else end = go(from, node, left, how);
  });
  onDestroy(() => { end(); short(); });
</script>

<div class="pages">{#key one}<div class="page" {@attach comes} out:stays><div class="in">{@render children()}</div></div>{/key}</div>

<style>
  /* Nothing in it stands over what is beside it, and a page that comes from the side makes nothing wider. */
  .pages { display: grid; grid-template-columns: minmax(0, 1fr); overflow-x: clip; isolation: isolate; }
  .page { grid-area: 1 / 1; min-width: 0; }
  .page:global([data-leaves]) { position: fixed; inset: 0; overflow: clip; pointer-events: none; }
  .page:global([data-leaves]) > .in { position: absolute; inset-inline: 0; }
  .page:global([data-over]) { position: relative; z-index: 1; overflow: clip; background: var(--canvas); }
  .page:global([data-over][data-leaves]) { position: fixed; }
</style>
