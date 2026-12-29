<!-- One award in one look, at any size. It knows where the pointer is, and plays from nothing to all of it when it is earned. -->
<script lang="ts">
  import type { Component } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import type { Award, Drawn } from './award';
  let { a, draws: Draws, lasts = 2400, plays = 0, waits = false, label, onclick, ondone }: {
    a: Award; draws: Component<Drawn>;
    /** How long it takes to be earned, in ms. */
    lasts?: number;
    /** Another number plays it again. 0 has it there at once. */
    plays?: number;
    /** Nothing of it is there until it plays. */
    waits?: boolean;
    label?: string; onclick?: (event: MouseEvent) => void; ondone?: () => void;
  } = $props();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let wide = $state(0), g = $state(1), x = $state(0), y = $state(0), near = $state(0);
  let to = { x: 0, y: 0, near: 0 }, frame = 0;
  // by hand: follows the hand closely, and takes about half a second to go back
  const follow = () => { const by = to.near ? 0.2 : 0.1; x += (to.x - x) * by; y += (to.y - y) * by; near += (to.near - near) * by; frame = Math.abs(to.x - x) + Math.abs(to.y - y) + Math.abs(to.near - near) > 0.002 ? requestAnimationFrame(follow) : 0; };
  const go = (next: typeof to) => { if (calm) return; to = next; if (!frame) frame = requestAnimationFrame(follow); };
  const moved = (event: PointerEvent) => { const box = (event.currentTarget as Element).getBoundingClientRect(); go({ x: Math.min(1, Math.max(-1, ((event.clientX - box.left) / box.width) * 2 - 1)), y: Math.min(1, Math.max(-1, ((event.clientY - box.top) / box.height) * 2 - 1)), near: 1 }); };
  $effect(() => () => cancelAnimationFrame(frame));
  $effect.pre(() => {
    if (!plays) { g = waits ? 0 : 1; return; }
    if (calm) { g = 1; ondone?.(); return; }
    let at = 0, start = 0; g = 0;
    const step = (now: number) => { start ||= now; g = Math.min(1, (now - start) / lasts); if (g < 1) at = requestAnimationFrame(step); else ondone?.(); };
    at = requestAnimationFrame(step);
    return () => cancelAnimationFrame(at);
  });
  const size: Attachment<HTMLElement> = (node) => { const seen = new ResizeObserver(() => { wide = node.clientWidth; }); seen.observe(node); return () => seen.disconnect(); };
</script>

<svelte:element this={onclick ? 'button' : 'div'} type={onclick ? 'button' : undefined} role={onclick ? undefined : 'img'} class="one" class:pressed={!!onclick} data-lg-ignore aria-label={label ?? `${a.name}, ${a.line}`} style:--u="{wide / 100}px" {onclick} onpointermove={moved} onpointerleave={() => go({ x: 0, y: 0, near: 0 })} onfocus={() => go({ x: 0.4, y: -0.3, near: 1 })} onblur={() => go({ x: 0, y: 0, near: 0 })} {@attach size}>
  {#if wide}<Draws {a} {g} {x} {y} {near} big={wide > 220} />{/if}
</svelte:element>

<style>
  .one { position: relative; display: block; width: 100%; aspect-ratio: var(--shape-square); padding: 0; border: 0; background: none; color: inherit; text-align: center; -webkit-user-select: none; user-select: none; }
  .pressed { cursor: pointer; border-radius: var(--radius); }
</style>
