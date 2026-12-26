// A finger or a pointer on something, as where it is within it. Sketches only: the kit has its own ways, which the picked idea will use.
export type Held = { x: number; y: number; dx: number; dy: number; rect: DOMRect; first: boolean; last: boolean; event: PointerEvent };
/** `x` and `y` run from 0 to 1 across it, `dx` and `dy` are px since the last. */
export const hand = (hear: (held: Held) => void) => (node: HTMLElement | SVGElement) => {
  let on = false, lx = 0, ly = 0;
  const tell = (event: PointerEvent, first: boolean, last: boolean) => {
    const rect = node.getBoundingClientRect();
    hear({ x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height, dx: event.clientX - lx, dy: event.clientY - ly, rect, first, last, event });
    lx = event.clientX; ly = event.clientY;
  };
  const down = (event: PointerEvent) => { on = true; lx = event.clientX; ly = event.clientY; node.setPointerCapture(event.pointerId); tell(event, true, false); };
  const move = (event: PointerEvent) => { if (on) tell(event, false, false); };
  const up = (event: PointerEvent) => { if (on) { on = false; tell(event, false, true); } };
  node.addEventListener('pointerdown', down as EventListener); node.addEventListener('pointermove', move as EventListener); node.addEventListener('pointerup', up as EventListener); node.addEventListener('pointercancel', up as EventListener);
  return () => { node.removeEventListener('pointerdown', down as EventListener); node.removeEventListener('pointermove', move as EventListener); node.removeEventListener('pointerup', up as EventListener); node.removeEventListener('pointercancel', up as EventListener); };
};
export const within = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));
