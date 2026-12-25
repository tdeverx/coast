// Pulling the player open or shut. The film follows the finger, and is thrown the rest of the way.
import type { Player } from './player.svelte';
export function pull(e: PointerEvent, p: Player, tap?: (e: PointerEvent) => void, how: 'both' | 'down' = 'both', grow = false) {
  if (e.button || !p.now) return; const y0 = e.clientY, x0 = e.clientX, from = p.wide.current, far = innerHeight * .8; let live = false, last = y0, time = e.timeStamp, v = 0;
  const move = (m: PointerEvent) => { const d = m.clientY - y0; if (!live) { if (Math.abs(m.clientX - x0) > 12 && Math.abs(d) < 12) { done(); return; } if (Math.abs(d) < 8 || how === 'down' && !grow && d < 0) return; live = true; document.body.style.userSelect = document.body.style.webkitUserSelect = 'none'; getSelection()?.removeAllRanges(); p.unfolded = false; p.tray = null; }
    v = v * .5 + (m.clientY - last) / Math.max(1, m.timeStamp - time) * .5; last = m.clientY; time = m.timeStamp; const o = from - (grow ? -1 : 1) * d / far; p.wide.set(o > 1 ? 1 + (o - 1) * .1 : Math.max(0, o), { instant: true }); };
  const up = (u: PointerEvent) => { done(); if (!live) { if (u.type === 'pointerup') tap?.(u); return; } const to = p.wide.current - (grow ? -1 : 1) * (u.timeStamp - time < 80 ? v : 0) * 220 / far > (grow ? .3 : .5); // Behind has a stop on the way up: what follows. Down puts that away again.
    if (p.way === 'behind' && from < .5 && !to) p.drawer = p.wide.current > .06 && p.shelf!.list.length > 1;
    if (to) p.full_(); else { p.big = true; p.small(); } };
  const done = () => { document.body.style.userSelect = document.body.style.webkitUserSelect = ''; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
