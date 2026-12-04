import { clamp } from './surfaces.mjs';
export const maxCatchmentDepth = 1.70;

// Air resistance, adhesion to glass and the angle an object can hold at rest.
const profiles = {
  snow:       [134, 1.05, .28, .80],
  leaves:     [86,   .86, .69, .83],
  confetti:   [43,  1.16, .48, .71],
  petals:     [56,   .96, .45, .78],
  seeds:      [35,  1.26, .81, .90],
  maple:      [111,  .78, .52, .72],
  needles:    [131,  .64, .70, .60],
  flowers:    [122,  .72, .76, .90],
  streamers:  [60,  1.12, .42, .85],
  stars:      [68,   .90, .52, .74],
  hearts:     [65,  1.03, .52, .78],
  flowerpaper:[48,  1.12, .53, .77],
  tickets:    [104,  .82, .35, .82],
  pixels:     [93,   .85, .10, .89],
};
export function restingPhysics(kind) {
  const [adhesion, drag, tilt, aspect] = profiles[kind] || [85, .9, .55, .8];
  return {adhesion, drag, tilt, aspect};
}

// Each ledge catches a different pattern of deep pockets and exposed clean glass.
// Fractions are local to the ledge, so banks follow it through scroll, scale and resize.
export function makeCatchment(slots, loose = false) {
  const sweep = Math.random() < .5 ? -1 : 1;
  const center = .09 + Math.random() * .82;
  const pockets = [{
    center, plateau: .025 + Math.random() * (loose ? .055 : .16),
    span: .050 + Math.random() * (loose ? .10 : .17),
    height: (loose ? .99 : .70) + Math.random() * .55, sweep,
  }];
  const count = 1 + Math.floor(Math.random() * 3);
  for (let i=0; i<count; i++) {
    const nearby = Math.random() < .36;
    const at = nearby ? clamp(center + (Math.random()-.5)*.37,.02,.98)
      : (center + .26 + Math.random()*.48) % 1;
    pockets.push({center: at, plateau: Math.random()*.031, span: .026 + Math.random()*.08,
      height: .19 + Math.random()*.66, sweep: Math.random() < .64 ? sweep : -sweep});
  }
  const floor = .025 + Math.random() * (loose ? .045 : .12);
  const phase = Math.random() * Math.PI * 2;
  const depth = new Float32Array(slots);
  const seedWeights = loose ? new Float32Array(slots) : null;
  let weight = 0;
  for (let i=0; i<slots; i++) {
    const u = (i + .5) / slots;
    let value = floor + .027 * Math.sin(u * 26 + phase);
    for (const pocket of pockets) {
      const dx = u - pocket.center;
      const run = pocket.span * (dx * pocket.sweep > 0 ? 1.58 : .70);
      const offset = Math.max(0,Math.abs(dx) - pocket.plateau) / run;
      const crown = .96 + .04 * Math.cos(dx * 15 + phase);
      value += pocket.height * Math.exp(-offset * offset) * crown;
    }
    depth[i] = clamp(value,.025,maxCatchmentDepth);
    if (loose) {
      // Give a dense pocket a larger share of the initial pieces. Each slot
      // still gets a chance of catching a stray on the exposed edge.
      weight += .043 + depth[i] * depth[i];
      seedWeights[i] = weight;
    }
  }
  return {depth, seedWeights};
}

export function seedPosition({seedWeights}) {
  let low = 0, high = seedWeights.length - 1;
  const target = Math.random() * seedWeights[high];
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (target < seedWeights[mid]) high = mid;
    else low = mid + 1;
  }
  return (low + Math.random()) / seedWeights.length;
}

// Closest point on the swept cursor segment. A single quick stroke should contact
// pieces between pointer events as well as the ones directly under its end point.
export function brushInfluence(x, y, brush) {
  if (x < brush.left || x > brush.right || y < brush.top || y > brush.bottom) return 0;
  const t = clamp(((x - brush.x) * brush.dx + (y - brush.y) * brush.dy) / brush.length2, 0, 1);
  const offsetX = x - brush.x - t * brush.dx, offsetY = y - brush.y - t * brush.dy;
  return Math.max(0, 1 - (offsetX * offsetX + offsetY * offsetY) / (brush.radius * brush.radius));
}
export function pointerStroke(x, y, toX, toY, seconds) {
  const dx = toX - x, dy = toY - y, length2 = dx * dx + dy * dy;
  if (length2 < 3) return null;
  const length = Math.sqrt(length2), speed = Math.min(1400, length / Math.max(.012, seconds));
  const radius = clamp(19 + speed * .035, 19, 56);
  return {x, y, dx, dy, length, length2, radius,
    vx: dx / length * speed, vy: dy / length * speed,
    left: Math.min(x,toX) - radius, right: Math.max(x,toX) + radius,
    top: Math.min(y,toY) - radius, bottom: Math.max(y,toY) + radius};
}
