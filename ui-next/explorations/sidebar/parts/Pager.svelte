<!-- NEW. Pages inside a sidebar. The exploration picks one page change and every page uses it. -->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte';
  import Detail from './Detail.svelte';
  import { useNav } from '../system/hub.svelte';
  import { reduced, useMoves } from '../../../system/feel';
  let { children, side = 'right', foot }: { children: Snippet; side?: 'left' | 'right'; foot?: Snippet } = $props();
  const nav = useNav(), moves = useMoves();
  let box: HTMLElement, scrolled = $state(false);
  const key = $derived(nav.page ? JSON.stringify(nav.page) + nav.stack.length : 'home');
  $effect(() => { key; scrolled = false; });
  function change(_n: Element, { entering }: { entering: boolean }) {
    if (reduced()) return { duration: 0 };
    const kind = moves.feel.page, dir = nav.direction * (side === 'left' ? -1 : 1), deep = nav.direction * (entering ? 1 : -1);
    return { duration: moves.duration, css: (t: number) => {
      const k = entering ? moves.ease(t) : 1 - moves.ease(1 - t), away = 1 - k, op = Math.min(1, Math.max(0, entering ? t * 2.2 : t * 3 - 1.4));
      if (kind === 'push') return deep > 0 ? `transform:translate3d(${away * 108}%,0,0);z-index:2` : `transform:translate3d(${-away * 30}%,0,0);opacity:${op}`;
      if (kind === 'focus') return `opacity:${op};filter:blur(${Math.max(0, away) * 16}px);transform:scale(${1 + away * (deep > 0 ? .06 : -.06)})`;
      if (kind === 'lift') return deep > 0 ? `transform:translate3d(0,${away * 104}%,0);z-index:2` : `transform:scale(${1 - away * .1}) translateY(${-away * 12}px);opacity:${op};transform-origin:50% 0`;
      if (kind === 'turn') return `transform:perspective(1100px) rotateY(${away * 84 * dir * (entering ? 1 : -1)}deg);transform-origin:${side === 'right' ? 100 : 0}% 50%;opacity:${op}`;
      return `opacity:${op};transform:scale(${1 + away * (deep > 0 ? -.03 : .02)})`;
    } };
  }
  // Art carries on from the thing that was pressed into the page it opened.
  async function fly(node: HTMLElement) {
    const from = nav.origin; nav.origin = null;
    if (!from || moves.feel.page !== 'zoom' || reduced()) return;
    await tick();
    const hero = node.querySelector<HTMLElement>('[data-hero]'); if (!hero) return;
    const to = hero.getBoundingClientRect(), base = box.getBoundingClientRect();
    const ghost = document.createElement('img'); ghost.src = from.src; ghost.alt = '';
    ghost.style.cssText = `position:absolute;object-fit:cover;z-index:9;pointer-events:none;left:${to.left - base.left}px;top:${to.top - base.top}px;width:${to.width}px;height:${to.height}px`;
    box.append(ghost); hero.style.visibility = 'hidden';
    const dx = from.rect.left - to.left, dy = from.rect.top - to.top;
    const run = ghost.animate([{ left: `${to.left - base.left + dx}px`, top: `${to.top - base.top + dy}px`, width: `${from.rect.width}px`, height: `${from.rect.height}px`, borderRadius: from.radius }, { left: `${to.left - base.left}px`, top: `${to.top - base.top}px`, width: `${to.width}px`, height: `${to.height}px`, borderRadius: '0px' }], { duration: moves.duration, easing: moves.curve });
    await run.finished.catch(() => {}); hero.style.visibility = ''; ghost.animate([{ opacity: 1 }, { opacity: 0 }], 120).finished.finally(() => ghost.remove());
  }
  function arrive(node: HTMLElement) { if (nav.page) { fly(node); node.querySelector<HTMLElement>('[data-back-wrap] button')?.focus({ preventScroll: true }); } }
</script>
<div class="pager" bind:this={box}>
  {#key key}
    <div class="leaf scroller" class:deep={!!nav.page} use:arrive in:change={{ entering: true }} out:change={{ entering: false }} onscroll={e => scrolled = e.currentTarget.scrollTop > 6}>
      {#if nav.page}<Detail page={nav.page} />{:else}{@render children()}{/if}
    </div>
  {/key}
  {#if scrolled}<div class="edge"><ProgressiveBlur edge="top" size="100%" radius={10} steps={3} /></div><div class="edge shade" data-side={side}></div>{/if}
  <div class="edge low"><ProgressiveBlur edge="bottom" size="100%" radius={6} steps={2} /></div><div class="edge low shade" data-side={side}></div>
  {#if foot && !nav.page}<div class="foot">{@render foot()}</div>{/if}
</div>
<style>
  .pager { position: relative; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); height: 100%; min-height: 0; overflow: clip; }
  .leaf { grid-area: 1 / 1; padding: 24px var(--hub-gutter) 104px; display: grid; gap: var(--group-gap); align-content: start; overflow-x: clip; }
  .deep { padding-top: 0; }
  .edge { position: absolute; inset: 0 0 auto; height: 76px; pointer-events: none; z-index: 1; } .low { inset: auto 0 0; height: 72px; }
  /* The dark part of each edge fades towards the page too, so the sidebar never shows where it stops. A mask would switch the blur off, so it's its own layer. */
  .shade { background: linear-gradient(rgb(0 0 0 / .55), transparent); mask-image: linear-gradient(to left, #000 72%, transparent); } .shade.low { background: linear-gradient(transparent, rgb(0 0 0 / .5)); } .shade[data-side=left] { mask-image: linear-gradient(to right, #000 72%, transparent); }
  .foot { position: absolute; inset: auto var(--hub-gutter) 20px; z-index: 3; }
</style>
