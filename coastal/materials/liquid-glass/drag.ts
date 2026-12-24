// Port of unzoid/liquid-glass SurfaceDemo (MIT; see vendor/LICENSE).
import type { Link } from '../linked.svelte';
import { motions } from '../../tokens/motion';
import { createSpring, springTo, stepSpring } from './vendor';

export function translationBounds(stage: HTMLElement, surface: HTMLElement, inset: number) {
  return {
    x: Math.max(0, (stage.clientWidth - surface.offsetWidth) / 2 - inset),
    y: Math.max(0, (stage.clientHeight - surface.offsetHeight) / 2 - inset),
  };
}

export function limitTranslation(value: number, limit: number) {
  return Math.min(limit, Math.max(-limit, value));
}

export function movableSurface(surface: HTMLElement, stage: HTMLElement, link: Link, inset = 12) {
  let x = 0;
  let y = 0;
  let drag: { id: number; startX: number; startY: number; x: number; y: number; maxX: number; maxY: number } | undefined;
  const initialTransform = surface.style.transform;
  let stop: (() => void) | undefined;
  const write = () => { surface.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };

  const down = (event: PointerEvent) => {
    stop?.();
    const limits = translationBounds(stage, surface, inset);
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x, y, maxX: limits.x, maxY: limits.y };
    surface.setPointerCapture(event.pointerId);
    surface.setAttribute('data-dragging', '');
  };
  const move = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return;
    x = limitTranslation(drag.x + event.clientX - drag.startX, drag.maxX);
    y = limitTranslation(drag.y + event.clientY - drag.startY, drag.maxY);
    write();
  };
  const end = (event: PointerEvent) => {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    surface.removeAttribute('data-dragging');
  };
  const reset = () => {
    stop?.();
    const back = createSpring(link.still ? 0 : 1), from = { x, y };
    springTo(back, 0, { response: motions.carry.response, dampingRatio: 1 - motions.carry.bounce });
    stop = link.run((dt) => {
      const on = stepSpring(back, dt);
      x = from.x * back.value;
      y = from.y * back.value;
      write();
      return on;
    });
  };

  surface.addEventListener('pointerdown', down);
  surface.addEventListener('pointermove', move);
  surface.addEventListener('pointerup', end);
  surface.addEventListener('pointercancel', end);
  surface.addEventListener('dblclick', reset);
  return () => {
    stop?.();
    if (drag && surface.hasPointerCapture(drag.id)) surface.releasePointerCapture(drag.id);
    surface.removeAttribute('data-dragging');
    surface.removeEventListener('pointerdown', down);
    surface.removeEventListener('pointermove', move);
    surface.removeEventListener('pointerup', end);
    surface.removeEventListener('pointercancel', end);
    surface.removeEventListener('dblclick', reset);
    surface.style.transform = initialTransform;
  };
}
