// A local canvas rides the same native scrolling layer as its artwork, even
// while the main thread is busy. Clipped controls use the unclipped sibling lane.
const positioned = new WeakMap();
function holdPosition(host, position) {
  const held = positioned.get(host);
  if (held) { held.count++; return; }
  if ((position ?? getComputedStyle(host).position) !== 'static') return;
  positioned.set(host, {count:1, previous:host.style.position});
  host.style.position = 'relative';
}
function releasePosition(host) {
  const held = positioned.get(host);
  if (!held || --held.count) return;
  if (host.style.position === 'relative') host.style.position = held.previous;
  positioned.delete(host);
}

export function createContactLayer(element, name, ledge) {
  // The 1px positioned host contains layout while allowing the ink to paint
  // beyond it. Transparent canvas padding must never lengthen a page or shelf.
  const layer = document.createElement('span');
  layer.dataset.seasonalContactHost = '';
  layer.setAttribute('aria-hidden','true');
  layer.inert = true;
  layer.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;contain:layout;overflow:visible;pointer-events:none;user-select:none;margin:0;padding:0;border:0;z-index:4;';
  const canvas = document.createElement('canvas');
  canvas.dataset.seasonalContact = name;
  canvas.style.cssText = 'position:absolute;inset:auto;pointer-events:none;max-width:none;max-height:none;margin:0;padding:0;border:0;';
  layer.append(canvas);
  const {position, sibling, zIndex} = ledge.contactHost;
  const fixed = sibling && position === 'fixed';
  const host = sibling ? element.parentElement : element;
  if (fixed) layer.style.position = 'fixed';
  else holdPosition(host, sibling ? undefined : position);
  if (sibling && Number(zIndex) > 4) layer.style.zIndex = zIndex;
  if (sibling) element.after(layer);
  else element.append(layer);
  const ctx = canvas.getContext('2d');
  let destroyed = false;
  function setPx(property, value) {
    const next = (Math.round(value * 1000) / 1000) + 'px';
    if (canvas.style[property] !== next) canvas.style[property] = next;
  }
  return {
    canvas, sibling,
    fit(ledge, x, y, width, height, dpr) {
      const {box} = ledge;
      // Fixed siblings keep the same containing block even if a page scrolls
      // beneath a clipped, floating glass control.
      let sx = ledge.scaleX, sy = ledge.scaleY;
      let dx = -ledge.clientLeft, dy = -ledge.clientTop;
      if (sibling) {
        const anchor = fixed ? layer : host;
        const parent = anchor.getBoundingClientRect();
        sx = parent.width / (anchor.offsetWidth || 1) || 1;
        sy = parent.height / (anchor.offsetHeight || 1) || 1;
        dx = (box.left - parent.left) / sx + (fixed ? 0 : host.scrollLeft - host.clientLeft);
        dy = (box.top - parent.top) / sy + (fixed ? 0 : host.scrollTop - host.clientTop);
      }
      setPx('left', dx + x / sx);
      setPx('top', dy + y / sy);
      setPx('width', width / sx);
      setPx('height', height / sy);
      const w = Math.max(1, Math.ceil(width * dpr)), h = Math.max(1, Math.ceil(height * dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      return ctx;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      layer.remove();
      canvas.width = canvas.height = 1;
      if (!fixed) releasePosition(host);
    },
  };
}
