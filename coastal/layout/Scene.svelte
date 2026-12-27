<!--
  The picture of what a page is about, in the top right corner behind it, running out along the diagonal on the curve of the blur.
  It comes out of where it stood small, goes back there, and stays in the corner whatever scrolls over it. A little of what is behind it shows through.
-->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import Fade from '../materials/Fade.svelte';
  import Plane from '../materials/Plane.svelte';
  import { useMotion } from '../materials/linked.svelte';
  let { art, out, within = false, from, onback }: {
    art: string;
    /** It belongs in the corner now. */
    out: boolean;
    /** In the corner of what it stands in, like a panel, instead of the screen's. That clips it. */
    within?: boolean;
    /** What shows it small. That is asked with every step, since it may move meanwhile. Without it the picture comes up where it is. */
    from?: () => HTMLElement | null | undefined;
    /** It is back where it came from. */
    onback?: () => void;
  } = $props();
  const { share } = useMotion();
  let corner = $state<HTMLElement>(), node = $state<HTMLElement>(), at = $state(0), set = $state(false);
  let small: HTMLElement | null | undefined;
  // It starts where it was, and only then sets off.
  $effect(() => { queueMicrotask(() => { set = true; }); });
  const show = (share: number) => { if (small) small.style.opacity = share ? Math.max(0, 1 - share).toFixed(4) : ''; };
  /** Written down in the same step as everything else that moves, or the glass would see it a moment later. */
  function place(share: number) {
    at = share;
    if (!node || !corner) return;
    const now = from?.();
    if (now !== small) { show(0); small = now; }
    // The two lie on each other at the start, so one gives way to the other without a gap.
    show(share);
    const there = share !== 1 && small?.isConnected && small.offsetWidth ? small.getBoundingClientRect() : undefined, rest = corner.getBoundingClientRect(), { style } = node;
    // The small one may show only a part of it, so this one comes up out of that instead of covering it. by hand: all there after a quarter of the way
    style.opacity = share === 1 ? '' : Math.min(1, Math.max(0, there ? 4 * share : share)).toFixed(4);
    if (!there) { for (const name of ['width', 'height', 'translate']) style.removeProperty(name); return; }
    const way = (from: number, to: number) => `${(from + (to - from) * share).toFixed(2)}px`;
    style.width = way(there.width, rest.width);
    style.height = way(there.height, rest.height);
    style.translate = `${way(there.x - rest.x, 0)} ${way(there.y - rest.y, 0)}`;
  }
  $effect(() => () => show(0));
  /** Its sides are soft as soon as it is all there, so it never looks like a box. by hand: a quarter of the way */
  const soft = $derived(Math.min(1, 4 * at));
  /** The two that end at the screen's edge are soft only on the way there. by hand: the same quarter */
  const between = $derived(Math.min(soft, 4 * Math.max(0, 1 - at)));
</script>

{#snippet picture()}
  <div class="corner" class:within aria-hidden="true" bind:this={corner}>
    <div class="picture" bind:this={node} {@attach share('--over', () => set && out, 'push', { hear: place, gone: () => { if (set) onback?.(); } })}>
      <Fade edge="bottom left" lets much={at}><Fade edge="left" late much={soft}><Fade edge="bottom" late much={soft}><Fade edge="top" late much={between}><Fade edge="right" late much={between}><img {@attach unbroken} src={art} alt="" draggable="false" /></Fade></Fade></Fade></Fade></Fade>
    </div>
  </div>
{/snippet}

{#if within}{@render picture()}{:else}<Plane past>{@render picture()}</Plane>{/if}

<style>
  /* As wide as the blur it stands on, and as high. On a phone that is the whole screen. */
  .corner { position: absolute; top: var(--space-section); right: var(--space-section); width: min(100vw, var(--reach-side)); aspect-ratio: var(--shape-square); }
  .within { top: 0; right: 0; width: 100%; pointer-events: none; }
  /* As round as what it comes out of, and square once it is in the corner. */
  .picture { --over: 0; --corner: calc(var(--radius) * max(0, 1 - var(--over))); position: absolute; top: 0; left: 0; width: 100%; height: 100%; border-radius: var(--corner); overflow: clip; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
