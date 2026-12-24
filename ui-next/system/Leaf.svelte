<!-- One page of Pages. It keeps the movement it was opened with, so its own rows arrive on the same spring. -->
<script lang="ts" generics="P">
  import type { Snippet } from 'svelte';
  import type { TransitionConfig } from 'svelte/transition';
  import { reduced, setMoves, type Moves } from './feel';
  import type { How, Step, Trail } from './trail.svelte';
  let { step, deep, trail, moves, children, onscroll, solid }: { step: Step<P>; deep: boolean; trail: Trail<P>; moves: Record<How, Moves>; children: Snippet<[P, boolean]>; onscroll?: (top: number, page: HTMLElement) => void; solid: boolean } = $props();
  // A page keeps what it opened with while it is leaving.
  // svelte-ignore state_referenced_locally
  const mine = step, first = !deep, own = moves[trail.how]; setMoves(() => own);
  function change(_n: Element, { entering }: { entering: boolean }): TransitionConfig {
    if (reduced() || trail.still) return { duration: 0 };
    const move = moves[trail.how], kind = trail.how, deeper = trail.direction * (entering ? 1 : -1);
    return { duration: move.duration, css: t => {
      const k = entering ? move.ease(t) : 1 - move.ease(1 - t), away = 1 - k, seen = Math.min(1, Math.max(0, entering ? t * 2.2 : t * 3 - 1.4));
      if (kind === 'push') return deeper > 0 ? `transform:translate3d(${away * 108}%,0,0);z-index:2` : `transform:translate3d(${-away * 30}%,0,0);opacity:${seen}`;
      if (kind === 'focus') return `opacity:${seen};filter:blur(${Math.max(0, away) * 16}px);transform:scale(${1 + away * (deeper > 0 ? .06 : -.06)})`;
      return `opacity:${seen};transform:scale(${1 + away * (deeper > 0 ? -.03 : .02)})${entering ? ';z-index:2' : ''}`;
    } };
  }
  // The pressed picture becomes the page's picture: it starts where it was and grows into place, under the words.
  function fly(page: HTMLElement) {
    const from = trail.origin, hero = page.querySelector<HTMLElement>('[data-hero]'); trail.origin = null;
    if (!from || !hero || reduced()) return;
    const box = (hero.offsetParent ?? page) as HTMLElement, base = box.getBoundingClientRect(), to = hero.getBoundingClientRect(), move = moves.carry, end = getComputedStyle(hero).borderRadius;
    // The page is still scaled down as it arrives, so measure from its corner rather than trusting its size.
    const k = base.width / box.offsetWidth || 1, at = (r: DOMRect, radius: string) => ({ left: `${(r.left - base.left) / k}px`, top: `${(r.top - base.top) / k}px`, width: `${r.width / k}px`, height: `${r.height / k}px`, right: 'auto', bottom: 'auto', borderRadius: radius });
    page.classList.add('carrying');
    hero.animate([at(from.rect, from.radius), at(to, end)], { duration: move.duration, easing: move.curve }).finished.catch(() => {}).finally(() => page.classList.remove('carrying'));
  }
  function arrive(page: HTMLElement) {
    page.scrollTop = mine.top; onscroll?.(mine.top, page); fly(page);
    if (deep && !trail.still) page.querySelector<HTMLElement>('[data-back] button')?.focus({ preventScroll: true });
  }
</script>
<div class="leaf scroller" style={own.css} class:solid class:deep={!first} use:arrive in:change|global={{ entering: true }} out:change|global={{ entering: false }} onscroll={e => { mine.top = e.currentTarget.scrollTop; onscroll?.(mine.top, e.currentTarget); }}>{@render children(mine.page, first)}</div>
<style>
  .leaf { grid-area: 1 / 1; position: relative; min-width: 0; overflow-x: clip; } .solid { background: #000; }
  .leaf:global(.carrying [data-hero]) { z-index: 0; } .leaf:global(.carrying [data-hero-frame]) { overflow: visible; }
</style>
