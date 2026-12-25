<!--
  Someone's picture on its way from one place to another and back: one picture, so it is never in both. Over all glass, or it would go out of focus under it.
  While it is out it is really there, in the piece it went to. This one is only seen on the way.
-->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import Avatar from '../elements/Avatar.svelte';
  import { useMotion } from '../materials/linked.svelte';
  let { face, out, from, to, hides = false, onback }: {
    /** Whose it is, as it looks in both places. */
    face: Pick<ComponentProps<typeof Avatar>, 'name' | 'art' | 'status' | 'pinned'>;
    /** It belongs over there now. */
    out: boolean;
    /** The two places. They are asked with every step, since either may move meanwhile. */
    from: () => HTMLElement | null | undefined;
    to: () => HTMLElement | null | undefined;
    /** Hides the one it comes from as well, for as long as this is there. */
    hides?: boolean;
    /** It is back where it came from. */
    onback: () => void;
  } = $props();
  const { share } = useMotion();
  let node = $state<HTMLElement>(), at = $state(0), set = $state(false), there: HTMLElement | null | undefined, home: HTMLElement | null | undefined;
  /** Where the two were last, for one that is gone before this has arrived. */
  let ends: [DOMRect?, DOMRect?] = [];
  // It starts where it was, and only then sets off.
  $effect(() => { queueMicrotask(() => { set = true; }); });
  const spot = (place: HTMLElement | null | undefined, before?: DOMRect) => (place?.isConnected && place.offsetWidth ? place.getBoundingClientRect() : before);
  const show = (place: HTMLElement | null | undefined, on: boolean) => { if (place) place.style.opacity = on ? '' : '0'; };
  // After everything has moved, so it arrives where the piece it goes to is by then.
  $effect(() => {
    const here = at, now = to();
    if (!node) return;
    if (now !== there) show(there, true);
    there = now;
    show(now, here === 1);
    const start = from();
    if (hides) { if (start !== home) show(home, true); show((home = start), false); }
    ends = [spot(start, ends[0]), spot(now, ends[1])];
    const [a, b] = ends, base = node.offsetParent?.getBoundingClientRect();
    if (!a || !b || !base) return;
    const way = (a: number, b: number) => a + (b - a) * here;
    node.style.width = node.style.height = `${way(a.width, b.width).toFixed(2)}px`;
    node.style.setProperty('--outer-height', node.style.width);
    node.style.translate = `${(way(a.x, b.x) - base.x).toFixed(2)}px ${(way(a.y, b.y) - base.y).toFixed(2)}px`;
  });
  $effect(() => () => { show(there, true); show(home, true); });
</script>

<span class="goes" class:there={at === 1} aria-hidden="true" data-lg-ignore bind:this={node} {@attach share('--over', () => set && out, 'push', { hear: (share) => { at = share; }, gone: () => { if (set) onback(); } })}><Avatar {...face} /></span>

<style>
  .goes { position: absolute; top: 0; left: 0; pointer-events: none; }
  .there { opacity: 0; }
</style>
