/**
 * Any cake: five shapes, and everything else comes from what went in. The sponge has the colour of the first, the filling of the second, and the last one is the glaze and what lies on top.
 * It is eight slices from the start, so one can be taken out anywhere.
 */
import * as THREE from 'three';
import { chance, lightOf, type CakeKind, type Drop } from '../rules';
import { fruit } from './fruit';
import { canvasOf, crumbs, css, finer, lathe, merged, mix, place, rounded, soft, strokes, textureOf, type Point } from './make';

const slices = 8, turn = Math.PI * 2 / slices, R = 0.62;
type Look = { line: Point[]; high: number; layers: number; hole: number; wave: (at: number) => number; bare?: boolean };
const looks: Record<CakeKind, Look> = {
  layer: { high: 0.72, layers: 4, hole: 0, wave: () => 0, line: rounded([[0, 0], [R, 0, 0.02], [R, 0.72, 0.05], [0, 0.72]]) },
  torte: { high: 0.34, layers: 5, hole: 0, wave: () => 0, line: rounded([[0, 0], [R * 1.08, 0, 0.03], [R * 1.08, 0.34, 0.075], [0, 0.34]]) },
  dome: { high: 0.62, layers: 3, hole: 0, wave: () => 0, line: rounded([[0, 0], [R, 0, 0.03], [R * 1.0, 0.33, 0.12], [R * 0.78, 0.55, 0.26], [0, 0.63]], 12) },
  ring: { high: 0.46, layers: 1, hole: 0.17, wave: (a) => 0.045 * Math.abs(Math.cos(a * 8)) ** 0.8 - 0.02, line: rounded([[0.17, 0], [R, 0, 0.09], [R * 1.02, 0.24, 0.16], [R * 0.7, 0.47, 0.2], [0.26, 0.42, 0.1], [0.17, 0.3, 0.08], [0.17, 0]], 10) },
  naked: { high: 0.66, layers: 3, hole: 0, bare: true, wave: () => 0, line: rounded([[0, 0], [R * 0.94, 0, 0.03], [R * 0.96, 0.17, 0.05], [R * 0.9, 0.2, 0.02], [R * 0.96, 0.24, 0.05], [R * 0.95, 0.39, 0.05], [R * 0.9, 0.42, 0.02], [R * 0.955, 0.46, 0.05], [R * 0.94, 0.62, 0.06], [0, 0.655]], 5) },
};

type Colours = { sponge: THREE.Color; dark: THREE.Color; fill: THREE.Color; cream: THREE.Color; top: THREE.Color; glaze: THREE.Color };
function coloursOf([sponge, filling, top]: Drop[]): Colours {
  const base = sponge!.what, deep = lightOf(base.juice) < 0.2;
  return {
    sponge: deep ? mix(base.juice, '#7a4526', 0.35) : mix('#f0cf90', base.juice, 0.52), dark: deep ? mix(base.juice, '#1c0d06', 0.4) : mix('#b97a3c', base.juice, 0.35),
    fill: mix(filling!.what.juice, '#ffffff', lightOf(filling!.what.juice) < 0.2 ? 0.06 : 0.12), cream: mix('#fff3df', filling!.what.juice, 0.13),
    top: new THREE.Color(top!.what.juice), glaze: mix(top!.what.juice, top!.what.colour, 0.45),
  };
}

/** What one sees where it is cut: layers with crumbs, what is between them, and the cream round all of it. */
function cut(look: Look, kind: CakeKind, c: Colours, seed: string) {
  const size = 640, { canvas, on } = canvasOf(size), next = chance(`${seed} cut`), wide = 0.72, at = (r: number, y: number): [number, number] => [r / wide * size, size - (y + 0.02) / wide * size], u = size / wide;
  on.fillStyle = css(c.cream); on.fillRect(0, 0, size, size);
  const crumb = (y0: number, y1: number, x0: number, x1: number, tint: THREE.Color) => {
    const [a, b] = at(x0, y1), [d, e] = at(x1, y0); on.fillStyle = css(tint); on.fillRect(a, b, d - a, e - b);
    for (let i = 0; i < 900 * (y1 - y0) / 0.15; i++) { const x = a + next() * (d - a), y = b + next() * (e - b), r = 0.8 + next() ** 4 * 6; on.fillStyle = css(mix(tint, next() > 0.45 ? c.dark : '#fff8e6', 0.12 + next() * 0.4)); on.beginPath(); on.ellipse(x, y, r * 1.3, r, next() * 3, 0, 7); on.fill(); }
    const edge = on.createLinearGradient(0, b, 0, e); edge.addColorStop(0, css(c.dark) + '66'); edge.addColorStop(0.1, css(c.dark) + '00'); edge.addColorStop(0.88, css(c.dark) + '00'); edge.addColorStop(1, css(c.dark) + '88'); on.fillStyle = edge; on.fillRect(a, b, d - a, e - b);
  };
  const band = (y: number, thick: number, x0: number, x1: number, tint: THREE.Color) => {
    const wave = (x: number) => (Math.sin(x * 30 + y * 90) + Math.sin(x * 57 + y * 31)) * 0.0025, steps = 60; on.beginPath();
    for (let i = 0; i <= steps; i++) { const x = x0 + (x1 - x0) * i / steps; on[i ? 'lineTo' : 'moveTo'](...at(x, y + thick / 2 + wave(x))); } for (let i = steps; i >= 0; i--) { const x = x0 + (x1 - x0) * i / steps; on.lineTo(...at(x, y - thick / 2 + wave(x + 0.3))); }
    on.fillStyle = css(tint); on.fill(); on.strokeStyle = css(mix(tint, '#fff', 0.35)) + '88'; on.lineWidth = 2; on.stroke();
  };
  if (kind === 'ring') {
    crumb(-0.02, 0.6, 0, 0.72, c.sponge);
    for (let i = 0; i < 3; i++) { on.strokeStyle = css(mix(c.fill, c.sponge, 0.1)); on.lineWidth = 0.034 * u; on.lineCap = 'round'; on.beginPath(); for (let s = 0; s <= 60; s++) { const a = s / 60 * 5.2 + i * 2.1, r = 0.035 + s / 60 * 0.1; on[s ? 'lineTo' : 'moveTo'](...at(0.41 + Math.cos(a) * r * 1.35, 0.22 + Math.sin(a) * r)); } on.stroke(); on.strokeStyle = css(c.dark) + '30'; on.lineWidth = 2; on.stroke(); }
  } else {
    const rim = look.bare ? 0 : kind === 'torte' ? 0.022 : 0.045, low = 0.012, high = look.high - (kind === 'dome' ? 0.1 : rim), many = look.layers, gap = kind === 'torte' ? 0.02 : look.bare ? 0.05 : 0.036;
    const each = (high - low - gap * (many - 1)) / many, end = (kind === 'torte' ? R * 1.08 : look.bare ? R * 1.1 : R) - rim;
    for (let i = 0; i < many; i++) { const y = low + i * (each + gap); crumb(y, y + each, 0, end, kind === 'torte' && i % 2 ? mix(c.sponge, c.dark, 0.45) : c.sponge); }
    for (let i = 0; i < many - 1; i++) { const y = low + each + i * (each + gap) + gap / 2; if (kind === 'torte') band(y, gap, 0, end, i % 2 ? c.cream : c.fill); else { band(y, gap, 0, end, c.cream); band(y - gap * 0.08, gap * 0.52, 0, end - 0.02, c.fill); } }
    if (kind === 'dome') { on.fillStyle = css(c.cream); on.fillRect(...at(0, look.high), size, 0.1 * u); }
  }
  return textureOf(canvas, true);
}

/** Glaze that ran over the edge: how far down it came, all round. */
function runs(seed: string) {
  const next = chance(`${seed} drips`), drops = Array.from({ length: 24 }, (_, i) => ({ at: (i + (next() - 0.5) * 0.75) / 24 * Math.PI * 2, long: 0.05 + next() ** 1.6 * 0.24, wide: 0.048 + next() * 0.026 }));
  return (a: number) => drops.reduce((most, { at, long, wide }) => { const d = Math.abs(Math.atan2(Math.sin(a - at), Math.cos(a - at))); return Math.max(most, long * Math.exp(-((d / wide) ** 4)) + 0.05 * Math.exp(-((d / (wide * 2.6)) ** 2))); }, 0.035);
}

/** One rosette of cream, piped in a turn. */
let rosette: THREE.BufferGeometry | undefined;
function piped() {
  if (rosette) return rosette;
  const shape = new THREE.CylinderGeometry(1, 1, 1, 96, 40, false), p = shape.getAttribute('position')!;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), flat = Math.hypot(p.getX(i), p.getZ(i)), body = Math.sin(Math.PI * Math.min(1, 0.22 + y * 0.8)) ** 0.75 * (1 - y * 0.42) + 0.02, ridge = 1 + 0.17 * Math.cos((a + y * 3.4) * 7) * (1 - y * 0.6); const r = flat * 0.085 * body * ridge * (y > 0.97 ? 0.2 : 1); p.setXYZ(i, Math.cos(a) * r, y * 0.125, Math.sin(a) * r); }
  shape.computeVertexNormals(); return (rosette = shape);
}

export type Cake = ReturnType<typeof cake>;
export function cake(kind: CakeKind, parts: Drop[], seed = parts.map(({ id }) => id).join()) {
  const look = looks[kind], c = coloursOf(parts), all = new THREE.Group(), top = parts[2]!.what, next = chance(seed), dark = lightOf(css(c.glaze)) < 0.2;
  const line = finer(look.line, 0.03), inside = cut(look, kind, c, seed);
  const skin = look.bare ? soft({ color: '#fff', map: inside, bumpMap: crumbs(), bumpScale: 1, roughness: 0.85, through: 0.12 })
    : kind === 'ring' ? soft({ color: mix(c.sponge, c.dark, 0.5), bumpMap: crumbs(), bumpScale: 1.6, roughness: 0.7, through: 0.1 })
    : kind === 'torte' ? new THREE.MeshPhysicalMaterial({ color: mix(c.glaze, '#1a0a05', dark ? 0 : 0.12), roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.02 })
    : kind === 'dome' ? soft({ color: mix(c.top, '#fff6ea', 0.42), roughness: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.4, through: 0.12 })
    : soft({ color: c.cream, bumpMap: strokes(), bumpScale: 1.4, roughness: 0.48, through: 0.1 });
  const face = soft({ map: inside, bumpMap: crumbs(), bumpScale: 1.3, roughness: 0.88, through: 0.1, side: THREE.DoubleSide });
  const glaze = soft({ color: c.glaze, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, through: 0.2, side: THREE.DoubleSide });
  const cream = soft({ color: mix(c.cream, '#ffffff', 0.25), roughness: 0.5, through: 0.12 }), long = runs(seed);

  /** The cut side, as a flat shape whose picture lies where the cake has it. */
  const flat = new THREE.Shape(look.line.map(([x, y]) => new THREE.Vector2(x, y))), side = new THREE.ShapeGeometry(flat, 4);
  { const p = side.getAttribute('position')!, uv = side.getAttribute('uv')!; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.72, (p.getY(i) + 0.02) / 0.72); }
  const glazed = kind === 'layer' || kind === 'ring' || kind === 'naked';
  const topAt = (r: number) => { let best = look.high; for (let i = 1; i < line.length; i++) { const [a, y] = line[i - 1]!, [b, z] = line[i]!; if ((a - r) * (b - r) <= 0 && a !== b && Math.max(y, z) > look.high * 0.45) best = y + (z - y) * (r - a) / (b - a); } return best; };

  const bodies: THREE.BufferGeometry[] = [], drips: { shape: THREE.BufferGeometry; start: number }[] = [], tops: THREE.Object3D[] = [];
  const steps = 26, along = 34, out: Point[] = look.hole ? line.slice(Math.floor(line.length * 0.18)) : line;
  /** Where one is after going `far` along the outside, from the middle of the top outwards and down. */
  const walk = [...out].reverse(), lengths = walk.map((_, i) => i ? Math.hypot(walk[i]![0] - walk[i - 1]![0], walk[i]![1] - walk[i - 1]![1]) : 0); for (let i = 1; i < lengths.length; i++) lengths[i]! += lengths[i - 1]!;
  const edge = lengths[walk.reduce((most, [r], i) => r > walk[most]![0] + 1e-4 && walk[i]![1] > look.high * 0.5 ? i : most, 0)]!;
  const spot = (far: number): [number, number, number, number] => { let i = lengths.findIndex((one) => one >= far); if (i < 1) i = far <= 0 ? 1 : lengths.length - 1; const a = walk[i - 1]!, b = walk[i]!, d = lengths[i]! - lengths[i - 1]! || 1, t = Math.max(0, Math.min(1, (far - lengths[i - 1]!) / d)), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, nx, ny]; };
  /** Lays the glaze: `much` is how far it has run. */
  function run(much: number) {
    for (const { shape, start } of drips) {
      const p = shape.getAttribute('position')!; let at = 0;
      for (let j = 0; j <= steps; j++) { const v = j / steps; for (let i = 0; i <= along; i++) { const a = start + i / along * turn, end = (edge * Math.min(1, much * 2.2)) + (kind === 'ring' ? -0.06 : 0) + (long(a) * (kind === 'ring' ? 0.8 : kind === 'naked' ? 0.55 : 1)) * Math.max(0, much * 1.8 - 0.8), far = Math.max(0.001, end) * v ** 0.72, [r, y, nx, ny] = spot(far), lip = Math.max(0, 1 - ((1 - v) / 0.085) ** 2), thick = v === 1 ? -0.004 : 0.011 + 0.013 * Math.sqrt(Math.max(0, 1 - v ** 18)) * lip; const rr = r + look.wave(a) * Math.min(1, r) + nx * thick; p.setXYZ(at++, Math.cos(a) * rr, y + ny * thick, Math.sin(a) * rr); } }
      p.needsUpdate = true; shape.computeVertexNormals(); shape.computeBoundingSphere();
    }
    if (drips.length) seamless(drips.map(({ shape }) => shape), along, steps + 1);
  }
  for (let i = 0; i < slices; i++) {
    const slice = new THREE.Group(), start = i * turn, mid = start + turn / 2; slice.userData.mid = mid;
    // A lathe starts along z and goes round the other way than the angles here, so it is laid out by hand.
    const body = new THREE.PlaneGeometry(1, 1, along, line.length - 1), p = body.getAttribute('position')!, uv = body.getAttribute('uv')!;
    line.forEach(([r, y], j) => { for (let k = 0; k <= along; k++) { const a = start + k / along * turn, rr = r + (r > look.hole + 0.02 ? look.wave(a) * Math.min(1, r) : 0), at = j * (along + 1) + k; p.setXYZ(at, Math.cos(a) * rr, y, Math.sin(a) * rr); if (look.bare) { const down = y > 0.63; uv.setXY(at, down ? r / 0.72 * 0.8 : 0.35 + 0.4 * ((k / along + i) % 2 > 1 ? 1 - k / along : k / along), down ? 0.7 : (y + 0.02) / 0.72); } else uv.setXY(at, (a / Math.PI / 2) * 4, (y + (y > look.high * 0.9 ? r : 0)) * 1.4); } });
    body.computeVertexNormals(); bodies.push(body); const outside = new THREE.Mesh(body, skin);
    const one = new THREE.Mesh(side, face), two = new THREE.Mesh(side, face); one.rotation.y = -start; two.rotation.y = -(start + turn);
    slice.add(outside, one, two);
    if (glazed) { const shape = new THREE.PlaneGeometry(1, 1, along, steps); drips.push({ shape, start }); const mesh = new THREE.Mesh(shape, glaze); mesh.name = 'glaze'; slice.add(mesh); }
    // What lies on top, the same on every slice, so nobody gets less.
    const on = new THREE.Group(); on.name = 'top';
    const lay = (thing: THREE.Object3D, r: number, by = 0, lean = 0, spin = next() * 6) => { const a = mid + by; thing.position.set(Math.cos(a) * r, topAt(r) + 0.012, Math.sin(a) * r); thing.rotation.set(lean, spin, 0); thing.userData.rest = thing.position.y; on.add(thing); };
    const cone = (r: number, by = 0, size = 1) => { const mesh = new THREE.Mesh(piped(), cream); mesh.scale.setScalar(size); lay(mesh, r, by); return mesh; };
    if (kind === 'layer') { cone(0.47, 0, 1.15); cone(0.47, turn / 2 - 0.0001, 0.8); const one = fruit(top, 0.5); lay(one, 0.46); one.position.y += 0.1; one.rotation.set(0, -mid + Math.PI / 2, 0.15); one.userData.rest = one.position.y; lay(fruit(top, 0.32), 0.2, 0, 0, next() * 6); }
    if (kind === 'torte') { cone(0.55, 0, 0.72); const one = fruit(top, 0.46); lay(one, 0.4, 0, 0, -mid + 1.2); if (i % 2) lay(fruit(parts[1]!.what, 0.3), 0.2, 0.1); }
    if (kind === 'dome') { for (let k = 0; k < 4; k++) { const bead = new THREE.Mesh(new THREE.SphereGeometry(0.03, 18, 12), cream), a = start + (k + 0.5) / 4 * turn; bead.position.set(Math.cos(a) * (R + 0.012), 0.026, Math.sin(a) * (R + 0.012)); slice.add(bead); } const one = fruit(top, 0.55); lay(one, 0.31, 0, 0, -mid); one.rotation.z = -0.25; if (i % 2 === 0) lay(fruit(top, 0.4), 0.09); }
    if (kind === 'ring') { const one = fruit(top, 0.44); lay(one, 0.4, 0, 0, -mid + Math.PI / 2); if (i % 2) lay(fruit(parts[1]!.what, 0.24), 0.34, 0.3); }
    if (kind === 'naked') { lay(fruit(top, 0.56), 0.4, (next() - 0.5) * 0.2, 0); lay(fruit(top, 0.46), 0.2, (next() - 0.5) * 0.3, 0); lay(fruit(parts[1]!.what, 0.34), 0.49, turn * 0.42); }
    if (kind !== 'dome' && kind !== 'torte') { // Crumbs of the first one, strewn over it.
      const bits = Array.from({ length: 16 }, () => { const a = start + 0.04 + next() * (turn - 0.08), r = (look.hole ? 0.3 : 0.1) + next() * (look.hole ? 0.24 : 0.42); const s = 0.006 + next() * 0.008; return { shape: new THREE.IcosahedronGeometry(s, 0), colour: mix(parts[0]!.what.colour, parts[0]!.what.second, next()), at: place(Math.cos(a) * r, topAt(r) + 0.015, Math.sin(a) * r, next() * 3, next() * 3, 0) }; });
      const strewn = new THREE.Mesh(merged(bits), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 })); strewn.userData.rest = 0; on.add(strewn);
    }
    slice.add(on); tops.push(on); slice.traverse((one) => { if (one instanceof THREE.Mesh) one.castShadow = one.receiveShadow = true; }); all.add(slice);
  }
  seamless(bodies, along, line.length); run(1);
  const cuts = all.children as THREE.Group[];
  return { all, cuts, high: look.high, tops, run,
    /** Takes a slice out by so much. */
    pull(i: number, far: number) { const one = cuts[i]!, a = one.userData.mid as number; one.position.set(Math.cos(a) * far, 0, Math.sin(a) * far); },
    /** Only the sponge, with cream or not, while it is being made. */
    bare(on: boolean) { all.traverse((one) => { if (one.name === 'glaze' || one.name === 'top') one.visible = !on; }); } };
}
/** Slices lie against each other without a line between them: the light on their edges is that of both. */
function seamless(shapes: THREE.BufferGeometry[], along: number, rows: number) {
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  shapes.forEach((shape, i) => { const one = shape.getAttribute('normal')!, two = shapes[(i + 1) % shapes.length]!.getAttribute('normal')!; for (let j = 0; j < rows; j++) { const end = j * (along + 1) + along, start = j * (along + 1); a.fromBufferAttribute(one, end).add(b.fromBufferAttribute(two, start)).normalize(); one.setXYZ(end, a.x, a.y, a.z); two.setXYZ(start, a.x, a.y, a.z); } });
}

/** What a cake stands on: thin white china with a line of gold. */
export function stand() {
  const all = new THREE.Group(), china = soft({ color: '#ece6dc', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, through: 0.05 });
  const plate = new THREE.Mesh(lathe(finer(rounded([[0, 0], [0.24, 0, 0.02], [0.2, 0.03, 0.03], [0.06, 0.1, 0.06], [0.055, 0.2, 0.05], [0.16, 0.262, 0.05], [0.8, 0.285, 0.01], [0.84, 0.325, 0.012], [0.825, 0.335, 0.008], [0.78, 0.305, 0.02], [0, 0.3]], 6), 0.03), 128), china);
  const line = new THREE.Mesh(new THREE.TorusGeometry(0.834, 0.0065, 12, 160), new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.2 })); line.rotation.x = Math.PI / 2; line.position.y = 0.331;
  all.add(plate, line); all.traverse((one) => { one.castShadow = one.receiveShadow = true; });
  return Object.assign(all, { high: 0.302 });
}
export function plate() {
  const all = new THREE.Group(), china = soft({ color: '#ece6dc', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, through: 0.05 });
  const body = new THREE.Mesh(lathe(finer(rounded([[0, 0.004], [0.2, 0.004, 0.02], [0.4, 0.04, 0.02], [0.395, 0.052, 0.01], [0.22, 0.02, 0.04], [0, 0.016]], 6), 0.03), 96), china), line = new THREE.Mesh(new THREE.TorusGeometry(0.398, 0.0045, 10, 120), new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.2 })); line.rotation.x = Math.PI / 2; line.position.y = 0.047;
  all.add(body, line); all.traverse((one) => { one.castShadow = one.receiveShadow = true; }); return all;
}
