<!-- Two of Coast's page changes for something small that hugs its content: push for one step further, refocus for somewhere new. -->
<script lang="ts" generics="K">
  import type { Snippet } from 'svelte'; import type { TransitionConfig } from 'svelte/transition'; import { reduced } from '../../../system/feel'; import { makeAll } from '../../../system/trail.svelte'; import { useArrival } from '../arrival.svelte';
  let { on, children, how }: { on: K; children: Snippet<[K]>; how?: 'push' | 'focus' } = $props(); const a = useArrival(), moves = makeAll(); let height = $state<number>();
  function change(_n: Element, { entering }: { entering: boolean }): TransitionConfig {
    const kind = how ?? a.how, move = moves[kind], dir = a.direction * (entering ? 1 : -1); if (reduced()) return { duration: 0 };
    return { duration: move.duration, css: t => { const k = entering ? move.ease(t) : 1 - move.ease(1 - t), away = 1 - k, seen = Math.min(1, Math.max(0, entering ? t * 2.2 : t * 3.4 - 2.2)); return kind === 'push' ? `opacity:${seen};transform:translate3d(${dir * away * 72}px,0,0)` : `opacity:${seen};filter:blur(${Math.max(0, away) * 14}px);transform:scale(${1 + away * dir * .05})`; } };
  }
  const measure = (node: HTMLElement) => { const o = new ResizeObserver(() => { if (!node.inert) height = node.offsetHeight; }); o.observe(node); return { destroy: () => o.disconnect() }; };
</script>
<div class="swap" style:height={height === undefined ? undefined : `${height}px`}>{#key on}<div class="leaf" use:measure in:change={{ entering: true }} out:change={{ entering: false }}>{@render children(on)}</div>{/key}</div>
<style>.swap { position: relative; width: 100%; transition: height var(--move); } .leaf { position: absolute; inset: 0 0 auto; }</style>
