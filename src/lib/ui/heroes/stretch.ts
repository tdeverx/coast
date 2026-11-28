/** Keep top-edge scroll feedback on the artwork, with the scroll position clamped. */
export function stretchHeroAtTop(hero: HTMLElement) {
  const sheet = hero.closest<HTMLElement>('.detail-expansion-scroll');
  const content = hero.closest<HTMLElement>('.detail-scroll');
  const surface = sheet ?? window;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let touch: { x: number; y: number } | undefined;
  let release: ReturnType<typeof setTimeout> | undefined;

  function atTop(event: Event) {
    const target = event.target instanceof Element ? event.target : null;
    if (reducedMotion.matches || !hero.getClientRects().length) return false;
    if (sheet) return sheet.scrollTop <= 0.5 && (content?.scrollTop ?? 0) <= 0.5;
    return (document.scrollingElement?.scrollTop ?? 0) <= 0.5 && !target?.closest('dialog[open]');
  }

  function reset() {
    clearTimeout(release);
    hero.style.removeProperty('--hero-pull');
  }

  function stretch(distance: number) {
    const scale = 1 + 0.06 * distance / (distance + 80);
    hero.style.setProperty('--hero-pull', `scaleY(${scale})`);
  }

  function onWheel(event: Event) {
    const { ctrlKey, deltaMode, deltaX, deltaY } = event as WheelEvent;
    if (ctrlKey || deltaY >= 0 || Math.abs(deltaX) >= -deltaY || !atTop(event)) {
      reset();
      return;
    }
    stretch(-deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? window.innerHeight : 1));
    clearTimeout(release);
    release = setTimeout(reset, 105);
  }

  function onTouchStart(event: Event) {
    const { touches } = event as TouchEvent;
    touch = touches.length === 1 && atTop(event) ? { x: touches[0].clientX, y: touches[0].clientY } : undefined;
  }

  function onTouchMove(event: Event) {
    const { touches } = event as TouchEvent;
    if (!touch || touches.length !== 1 || !atTop(event)) {
      onTouchEnd();
      return;
    }
    const distance = touches[0].clientY - touch.y;
    if (distance > Math.abs(touches[0].clientX - touch.x)) stretch(distance);
    else reset();
  }

  function onTouchEnd() {
    touch = undefined;
    reset();
  }

  const listeners = { wheel: onWheel, touchstart: onTouchStart, touchmove: onTouchMove,
    touchend: onTouchEnd, touchcancel: onTouchEnd };
  for (const [name, listener] of Object.entries(listeners)) surface.addEventListener(name, listener, { passive: true });
  reducedMotion.addEventListener('change', reset);
  return { destroy() {
    reset();
    for (const [name, listener] of Object.entries(listeners)) surface.removeEventListener(name, listener);
    reducedMotion.removeEventListener('change', reset);
  } };
}
