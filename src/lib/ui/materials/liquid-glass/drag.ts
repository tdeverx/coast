// Port of unzoid/liquid-glass SurfaceDemo (MIT; see vendor/LICENSE).
export function translationBounds(stage: HTMLElement, surface: HTMLElement, inset: number) {
  return {
    x: Math.max(0, (stage.clientWidth - surface.offsetWidth) / 2 - inset),
    y: Math.max(0, (stage.clientHeight - surface.offsetHeight) / 2 - inset),
  };
}

export function limitTranslation(value: number, limit: number) {
  return Math.min(limit, Math.max(-limit, value));
}

export function movableSurface(surface: HTMLElement, stage: HTMLElement, inset = 12) {
  let x = 0;
  let y = 0;
  let drag: { id: number; startX: number; startY: number; x: number; y: number; maxX: number; maxY: number } | undefined;
  const initialTransform = surface.style.transform;
  const initialTransition = surface.style.transition;

  const down = (event: PointerEvent) => {
    surface.style.transition = '';
    const limits = translationBounds(stage, surface, inset);
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x, y, maxX: limits.x, maxY: limits.y };
    surface.setPointerCapture(event.pointerId);
    surface.setAttribute('data-dragging', '');
  };
  const move = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return;
    x = limitTranslation(drag.x + event.clientX - drag.startX, drag.maxX);
    y = limitTranslation(drag.y + event.clientY - drag.startY, drag.maxY);
    surface.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  };
  const end = (event: PointerEvent) => {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    surface.removeAttribute('data-dragging');
  };
  const reset = () => {
    x = 0;
    y = 0;
    surface.style.transition = 'transform 420ms var(--ease-out, cubic-bezier(.23,1,.32,1))';
    surface.style.transform = 'translate(0px, 0px)';
  };

  surface.addEventListener('pointerdown', down);
  surface.addEventListener('pointermove', move);
  surface.addEventListener('pointerup', end);
  surface.addEventListener('pointercancel', end);
  surface.addEventListener('dblclick', reset);
  return () => {
    if (drag && surface.hasPointerCapture(drag.id)) surface.releasePointerCapture(drag.id);
    surface.removeAttribute('data-dragging');
    surface.removeEventListener('pointerdown', down);
    surface.removeEventListener('pointermove', move);
    surface.removeEventListener('pointerup', end);
    surface.removeEventListener('pointercancel', end);
    surface.removeEventListener('dblclick', reset);
    surface.style.transform = initialTransform;
    surface.style.transition = initialTransition;
  };
}
