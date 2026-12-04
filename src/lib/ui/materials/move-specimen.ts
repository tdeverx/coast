// Positions are relative to the usable travel distance so a resize keeps a sample in bounds.
type Position = { x: number; y: number };
type Options = {
  slot?: -1 | 0 | 1;
  enabled?: boolean;
  resetKey?: number;
  onposition?: (left: number, top: number) => void;
};
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function moveSpecimen(node: HTMLButtonElement, options: Options = {}) {
  const board = node.parentElement!;
  let position: Position | undefined;
  let drag: { id: number; x: number; y: number; start: Position } | undefined;
  let travelX = 0, travelY = 0;
  function home(): Position {
    const slot = options.slot ?? 0;
    if (board.clientHeight < 2 * node.offsetHeight + 16 && board.clientWidth >= 2 * node.offsetWidth + 16) {
      return { x: clamp(0.5 + slot * (node.offsetWidth + 16) / (2 * Math.max(1, travelX))), y: 0.5 };
    }
    return { x: 0.5, y: clamp(0.5 + slot * (node.offsetHeight + 16) / (2 * Math.max(1, travelY))) };
  }
  function place() {
    const { x, y } = position ?? home();
    const left = x * travelX, top = y * travelY;
    node.style.left = left + 'px';
    node.style.top = top + 'px';
    options.onposition?.(left, top);
  }
  function resize() {
    travelX = Math.max(0, board.clientWidth - node.offsetWidth);
    travelY = Math.max(0, board.clientHeight - node.offsetHeight);
    place();
  }
  function start(event: PointerEvent) {
    if (options.enabled === false || event.button !== 0 || !event.isPrimary) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: position ?? home() };
    node.focus({preventScroll: true});
    node.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    position = {
      x: clamp(drag.start.x + (event.clientX - drag.x) / Math.max(1, travelX)),
      y: clamp(drag.start.y + (event.clientY - drag.y) / Math.max(1, travelY))
    };
    place();
  }
  function release() { drag = undefined; }
  function key(event: KeyboardEvent) {
    if (options.enabled === false) return;
    const step = event.shiftKey ? 0.15 : 0.04;
    const {x, y} = position ?? home();
    switch (event.key) {
      case 'Home': position = undefined; break;
      case 'ArrowLeft': position = { x: clamp(x - step), y }; break;
      case 'ArrowRight': position = { x: clamp(x + step), y }; break;
      case 'ArrowUp': position = { x, y: clamp(y - step) }; break;
      case 'ArrowDown': position = { x, y: clamp(y + step) }; break;
      default: return;
    }
    event.preventDefault();
    place();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(board);
  observer.observe(node);
  resize();
  node.addEventListener('pointerdown', start);
  node.addEventListener('pointermove', move);
  node.addEventListener('lostpointercapture', release);
  node.addEventListener('keydown', key);
  return {
    update(next: Options) {
      if (next.resetKey !== options.resetKey) position = undefined;
      options = next;
      if (options.enabled === false && drag && node.hasPointerCapture(drag.id)) node.releasePointerCapture(drag.id);
      place();
    },
    destroy() {
      observer.disconnect();
      node.removeEventListener('pointerdown', start);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('lostpointercapture', release);
      node.removeEventListener('keydown', key);
    }
  };
}
