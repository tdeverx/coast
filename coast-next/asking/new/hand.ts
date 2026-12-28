// Concept piece, not in the kit: something a hand takes along one way, and lets go of. It springs back, or it goes.
import type { Attachment } from 'svelte/attachments';
export const taken = (way: 'x' | 'y', far: number, went: (direction: 1 | -1) => boolean): Attachment<HTMLElement> => (node) => {
  let from: number | undefined, at = 0;
  const put = (px: number) => { at = px; node.style.setProperty('--by', String(px)); };
  const down = (event: PointerEvent) => { if (event.button) return; from = way === 'x' ? event.clientX : event.clientY; node.dataset.held = ''; getSelection()?.removeAllRanges(); node.setPointerCapture(event.pointerId); };
  const move = (event: PointerEvent) => { if (from !== undefined) { const by = (way === 'x' ? event.clientX : event.clientY) - from; put(way === 'y' ? Math.max(0, by) : by); } };
  const up = () => { if (from === undefined) return; from = undefined; delete node.dataset.held; if (Math.abs(at) > far && went(at > 0 ? 1 : -1)) return; put(0); };
  for (const [name, hear] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]] as const) node.addEventListener(name, hear as EventListener);
};
