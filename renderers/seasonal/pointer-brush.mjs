import { pointerStroke } from './deposit-physics.mjs';

// Keep turns in a fast sweep, with at most six short segments per display frame.
const maxSegments = 6;
function cornerDistance(start, point, end) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy || 1)));
  return (point.x - start.x - t * dx) ** 2 + (point.y - start.y - t * dy) ** 2;
}

export function createPointerBrush(acceptsInput, applyStroke, signal) {
  const path = [];
  let frame = 0;
  let owner = null;
  let adjusting = false;

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    path.length = 0;
  }
  function record(event) {
    const point = {x: event.clientX, y: event.clientY, time: event.timeStamp, id: event.pointerId};
    const last = path.at(-1);
    if (last && point.id !== last.id) clear();
    else if (last && point.x === last.x && point.y === last.y) return;
    if (path.length >= 2 && cornerDistance(path.at(-2), last, point) < 1) path.pop();
    path.push(point);
    if (path.length <= maxSegments + 1) return;
    // Coalesced mouse events and a whole touch gesture can both exceed the budget.
    let least = Infinity, remove = 1;
    for (let i = 1; i < path.length - 1; i++) {
      const distance = cornerDistance(path[i-1], path[i], path[i+1]);
      if (distance < least) { least = distance; remove = i; }
    }
    path.splice(remove, 1);
  }
  function draw() {
    frame = 0;
    if (!acceptsInput()) { clear(); return; }
    let from = path[0];
    for (let i = 1; i < path.length; i++) {
      const to = path[i];
      const stroke = pointerStroke(from.x, from.y, to.x, to.y, Math.min(.1, (to.time - from.time) / 1000));
      if (!stroke) continue;
      applyStroke(stroke);
      from = to;
    }
    // Keep the last applied point so slow, one-pixel movements add up.
    path.length = 0;
    if (from) path.push(from);
  }
  function sample(event) {
    if (!event.isPrimary || adjusting || (owner !== null && owner !== event.pointerId)) return;
    if (event.pointerType === 'touch' && owner !== event.pointerId) return;
    if (!acceptsInput()) { if (path.length) clear(); return; }
    for (const point of event.getCoalescedEvents?.() ?? []) record(point);
    record(event);
    // A browser pan can begin with ordinary pointer moves. It cancels the contact
    // once it starts scrolling. Only apply touch paths that finish as a brush.
    if (event.pointerType !== 'touch' && path.length > 1 && !frame) frame = requestAnimationFrame(draw);
  }
  function end() {
    clear();
    owner = null;
    adjusting = false;
  }
  function endPointer(event) {
    if (event.isPrimary && (owner ?? path[0]?.id) === event.pointerId) end();
  }
  const passive = {capture: true, passive: true, signal};
  window.addEventListener('pointerover', event => { if (!event.relatedTarget) sample(event); }, passive);
  window.addEventListener('pointermove', sample, passive);
  window.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (owner !== null && owner !== event.pointerId)) return;
    clear();
    owner = event.pointerId;
    adjusting = !!event.target.closest?.('input, select, textarea, [role=slider], [draggable=true], [contenteditable]:not([contenteditable=false])');
    sample(event);
  }, passive);
  window.addEventListener('pointerup', event => {
    if (!event.isPrimary || owner !== event.pointerId) return;
    sample(event);
    cancelAnimationFrame(frame);
    draw();
    end();
    if (event.pointerType !== 'touch' && acceptsInput()) record(event);
  }, passive);
  window.addEventListener('pointercancel', endPointer, passive);
  window.addEventListener('pointerout', event => {
    if (event.relatedTarget && !(event.relatedTarget instanceof HTMLIFrameElement)) return;
    if (!event.isPrimary || (owner ?? path[0]?.id) !== event.pointerId) return;
    if (frame && event.pointerType !== 'touch') { cancelAnimationFrame(frame); draw(); }
    end();
  }, passive);
  window.addEventListener('blur', end, {signal});
  document.addEventListener('visibilitychange', end, {signal});
  return {clear};
}
