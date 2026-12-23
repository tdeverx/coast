/** Route raw wheel deltas through the DOM and glass together, without altering native touch or keyboard. */
export function linkWheelScroll(host: HTMLElement, syncScroll: (scroller: HTMLElement) => void) {
  const vertical = host.querySelector<HTMLElement>('.poster-scroll');
  if (!vertical) return;
  const rails = Array.from(host.querySelectorAll<HTMLElement>('.poster-rail'));
  // Wheel events have no cross-browser gesture ID. Keep the initial axis and rail through
  // the burst (including momentum), then let the first event of a fresh swipe pick again.
  const gestureGap = 150;
  let lastWheel = -Infinity;
  let axis: 'x' | 'y' = 'y';
  let rail: HTMLElement | undefined;
  const onWheel = (event: WheelEvent) => {
    if (!event.cancelable || event.ctrlKey || event.metaKey || event.deltaMode !== 0) return;
    const { deltaX, deltaY } = event;
    if (!deltaX && !deltaY) return;
    if (event.timeStamp - lastWheel >= gestureGap) {
      const hovered = event.target instanceof Element ? event.target.closest<HTMLElement>('.poster-rail') : null;
      // The lens is a sibling of the scroller, so use the rail under the lens if necessary.
      rail = hovered ?? rails.find((el) => {
        const box = el.getBoundingClientRect();
        return event.clientX >= box.left && event.clientX < box.right &&
          event.clientY >= box.top && event.clientY < box.bottom;
      });
      axis = rail && Math.abs(deltaX) > Math.abs(deltaY) ? 'x' : 'y';
    }
    lastWheel = event.timeStamp;
    if (axis === 'x' && rail) {
      // A row reaching its end must not hand a sideways swipe to the vertical scroller.
      event.preventDefault();
      const before = rail.scrollLeft;
      rail.scrollLeft += deltaX;
      if (rail.scrollLeft !== before) syncScroll(rail);
    } else {
      const before = vertical.scrollTop;
      const room = deltaY < 0 ? before : vertical.scrollHeight - vertical.clientHeight - before;
      if (deltaY && room > 0.5) {
        event.preventDefault();
        vertical.scrollTop += deltaY;
        if (vertical.scrollTop !== before) syncScroll(vertical);
      } else if (deltaX) {
        // Pass only the vertical component to the page at the stage boundary. A pure
        // vertical wheel can chain natively, so leave it alone.
        event.preventDefault();
        if (deltaY) window.scrollBy({ top: deltaY, behavior: 'instant' });
      }
    }
  };
  host.addEventListener('wheel', onWheel, { passive: false });
  return () => host.removeEventListener('wheel', onWheel);
}
