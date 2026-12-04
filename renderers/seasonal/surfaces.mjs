export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Scrolling a shelf moves only its descendants. The canvas rides its native
// scroll layer, but collisions still need fresh viewport coordinates before physics.
export function markSurfaceGeometry(surfaces, root) {
  let changed = false;
  for (const surface of surfaces) {
    if (root && !root.contains(surface.element)) continue;
    surface.needsMeasure = true;
    changed = true;
  }
  return changed;
}

// Foreground canvases sit above the app, so a card's scrolling ancestors
// must also clip its contact effects. Siblings share these bounds per measure.
function ancestorClip(ancestor, cache) {
  if (!ancestor || ancestor === document.body || ancestor === document.documentElement) return null;
  if (cache.has(ancestor)) return cache.get(ancestor);
  let clip = ancestor.matches(':modal, :popover-open') ? null : ancestorClip(ancestor.parentElement, cache);
  const style = getComputedStyle(ancestor);
  const x = style.overflowX !== 'visible', y = style.overflowY !== 'visible';
  if ((x || y) && ancestor.offsetWidth && ancestor.offsetHeight) {
    const box = ancestor.getBoundingClientRect();
    const sx = box.width / ancestor.offsetWidth, sy = box.height / ancestor.offsetHeight;
    const left = box.left + ancestor.clientLeft * sx, top = box.top + ancestor.clientTop * sy;
    clip = {
      left: Math.max(clip?.left ?? 0, x ? left : 0),
      top: Math.max(clip?.top ?? 0, y ? top : 0),
      right: Math.min(clip?.right ?? innerWidth, x ? left + ancestor.clientWidth * sx : innerWidth),
      bottom: Math.min(clip?.bottom ?? innerHeight, y ? top + ancestor.clientHeight * sy : innerHeight),
    };
  }
  cache.set(ancestor, clip);
  return clip;
}

export function withinClip(clip, x, y) {
  return !clip || (x >= clip.left && x <= clip.right && y >= clip.top && y <= clip.bottom);
}

function radiusPair(value, width, height) {
  const [x, y = x] = value.trim().split(/\s+/);
  const length = (unit, limit) => (parseFloat(unit) || 0) * (unit.endsWith('%') ? limit / 100 : 1);
  return [length(x, width), length(y, height)];
}

const measured = new WeakMap();
export function measureLedge(element, frame, ancestors = new WeakMap()) {
  // Water and particles share a display frame. Both collide with the same
  // transformed corners; imperative reads outside the frame always measure afresh.
  const cached = frame === undefined ? undefined : measured.get(element);
  if (cached && cached.frame === frame) return cached.ledge;
  const box = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const width = element.offsetWidth || 1;
  const height = element.offsetHeight || 1;
  const topLayer = element.matches(':modal, :popover-open');
  const clip = topLayer ? null : ancestorClip(element.parentElement, ancestors);
  const topLeft = radiusPair(style.borderTopLeftRadius, width, height);
  const topRight = radiusPair(style.borderTopRightRadius, width, height);
  const bottomLeft = radiusPair(style.borderBottomLeftRadius, width, height);
  const bottomRight = radiusPair(style.borderBottomRightRadius, width, height);
  // Scale all radii together when adjacent corners would overlap, as CSS does.
  const factor = Math.min(1, width / (topLeft[0] + topRight[0]), width / (bottomLeft[0] + bottomRight[0]),
    height / (topLeft[1] + bottomLeft[1]), height / (topRight[1] + bottomRight[1]));
  const scale = ([x, y]) => [x * factor * box.width / width, y * factor * box.height / height];
  // Native child ink uses this same read-phase snapshot. Reading offsetWidth
  // after appending or resizing each canvas would force layout once per card.
  const scaleX = box.width / width || 1, scaleY = box.height / height || 1;
  const position = style.position;
  const clipped = style.overflowX !== 'visible' || style.overflowY !== 'visible'
    || style.clipPath !== 'none' || /paint|strict|content/.test(style.contain);
  const contactHost = {position, sibling: clipped && !topLayer && position !== 'sticky', zIndex: style.zIndex};
  const ledge = { box, clip, contactHost, scaleX, scaleY, clientLeft: element.clientLeft, clientTop: element.clientTop, left: scale(topLeft), right: scale(topRight), bottomLeft: scale(bottomLeft), bottomRight: scale(bottomRight) };
  if (frame !== undefined) measured.set(element, {frame, ledge});
  return ledge;
}

function arc(x, width, left, right) {
  const atLeft = x < left[0];
  const dx = atLeft ? x : width - x;
  const [radiusX, radiusY] = atLeft ? left : right;
  if (dx >= radiusX || !radiusX || !radiusY) return { drop: 0, tilt: 0 };
  const offset = clamp(1 - dx / radiusX, 0, 1);
  const circleY = Math.sqrt(1 - offset * offset);
  const sign = atLeft ? -1 : 1;
  return {
    drop: radiusY * (1 - circleY),
    tilt: sign * Math.atan2(radiusY * offset, radiusX * circleY),
  };
}

export function ledgePoint(ledge, fraction, underside = false) {
  const { box, left, right, bottomLeft, bottomRight } = ledge;
  const x = clamp(fraction, 0, 1) * box.width;
  const corner = underside ? arc(x, box.width, bottomLeft, bottomRight) : arc(x, box.width, left, right);
  return {
    x: box.left + x,
    y: underside ? box.bottom - corner.drop : box.top + corner.drop,
    tilt: corner.tilt,
    grip: clamp((Math.cos(corner.tilt) - .18) / .61, 0, 1),
  };
}
