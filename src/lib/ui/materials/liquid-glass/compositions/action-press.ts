// The upstream ActionButton squeezes individual DOM actions over a shared glass surface.
import { createPressMachine, type GlassScene, type Rect } from '../vendor';
import { forecast, lookAhead } from '../vendor/scene/ios/forecast';

function faceTransform(body: Rect, width: number, height: number) {
  if (!width || !height) return '';
  const dx = body.x + (body.width - width) / 2;
  const dy = body.y + (body.height - height) / 2;
  return dx || dy || body.width !== width || body.height !== height
    ? `translate3d(${dx}px,${dy}px,0) scale(${body.width / width},${body.height / height})`
    : '';
}

export function actionPress(button: HTMLElement, getScene: () => GlassScene | undefined, kind: 'row' | 'action' = 'action') {
  const view = button.ownerDocument.defaultView;
  let stop: (() => void) | undefined;
  let release: (() => void) | undefined;
  const down = (event: PointerEvent) => {
    if (!view || event.defaultPrevented || !event.isPrimary || event.button !== 0 || release ||
      button.matches(':disabled,[aria-disabled=true]')) return;
    const scene = getScene();
    if (!scene || scene.reducedMotion || scene.error) return;
    stop?.();
    const machine = createPressMachine({ scale: kind === 'row' ? .98 : .945, pullLimit: 4, reducedMotion: () => scene.reducedMotion });
    const box = button.getBoundingClientRect();
    const width = button.offsetWidth;
    const height = button.offsetHeight;
    const point = (input: PointerEvent | Touch) => ({
      x: (input.clientX - box.left) * width / Math.max(1, box.width),
      y: (input.clientY - box.top) * height / Math.max(1, box.height),
    });
    const move = (input: PointerEvent) => {
      if (input.pointerId !== event.pointerId) return;
      machine.move(point(input));
      scene.requestFrame();
    };
    const touchMove = (input: TouchEvent) => {
      if (input.targetTouches.length !== 1 || !input.targetTouches[0]) return;
      machine.move(point(input.targetTouches[0]));
      scene.requestFrame();
    };
    const end = (input: PointerEvent) => { if (input.pointerId === event.pointerId) release?.(); };
    const blur = () => release?.();
    release = () => {
      view.removeEventListener('pointermove', move, true);
      button.removeEventListener('touchmove', touchMove);
      view.removeEventListener('pointerup', end, true);
      view.removeEventListener('pointercancel', end, true);
      view.removeEventListener('blur', blur);
      release = undefined;
      machine.release();
      scene.requestFrame();
    };
    machine.size(width, height);
    machine.press(point(event));
    view.addEventListener('pointermove', move, true);
    if (scene.controllers && event.pointerType === 'touch')
      button.addEventListener('touchmove', touchMove, { passive: true });
    view.addEventListener('pointerup', end, true);
    view.addEventListener('pointercancel', end, true);
    view.addEventListener('blur', blur);
    const playback = scene.controllers && !button.style.transform && !button.closest('[data-lg-menu-submenu],[data-lg-menu-subpanel]');
    const cancel = scene.animate((_now, dt) => {
      const frame = machine.advance(dt);
      const transform = faceTransform(frame.body, width, height);
      if (playback) scene.glide(button, { transform }, frame.moving
        ? lookAhead(machine.revision, () => forecast(machine, (t) => machine.advance(t)))
            .plan((next) => ({ transform: faceTransform(next.body, width, height) }))
        : undefined);
      else if (transform && button.style.getPropertyValue('--_lg-action-transform') !== transform)
        button.style.setProperty('--_lg-action-transform', transform);
      else if (!transform && button.style.getPropertyValue('--_lg-action-transform'))
        button.style.removeProperty('--_lg-action-transform');
      if (!machine.pressed && !frame.moving) stop?.();
      return frame.moving;
    }, { movesLayout: button.hasAttribute('data-lg-toolbar-item') });
    stop = () => {
      cancel();
      if (playback) {
        scene.glide(button, null);
        button.style.transform = '';
      }
      button.style.removeProperty('--_lg-action-transform');
      stop = undefined;
    };
  };
  button.addEventListener('pointerdown', down);
  return { destroy() {
    button.removeEventListener('pointerdown', down);
    release?.();
    stop?.();
    button.style.removeProperty('--_lg-action-transform');
  } };
}
