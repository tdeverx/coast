// A cover picked anywhere on the page flies into the hero's cover slot. It is the
// slot's own arrival with a different starting place, so it uses the same spring.
import type { TransitionConfig } from 'svelte/transition';
import { reduced, type Moves } from '../feel';
let from: DOMRect | undefined;
export const takeOff = (node?: Element | null) => { from = node?.getBoundingClientRect(); };
export function land(node: Element, { moves, y = 28, flown = true, i = 0 }: { moves: Moves; y?: number; flown?: boolean; i?: number }): TransitionConfig {
  if (!flown) return moves.arrive(node, { y, i });
  const start = from; from = undefined;
  if (reduced()) return { duration: 0 };
  if (!start?.width) return moves.arrive(node, { y });
  const end = node.getBoundingClientRect(), size = start.width / end.width - 1, dx = start.left - end.left, dy = start.top - end.top;
  return { duration: moves.duration, css: t => { const k = 1 - moves.ease(t); return `transform-origin:0 0;transform:translate3d(${dx * k}px,${dy * k}px,0) scale(${1 + size * k})`; } };
}
