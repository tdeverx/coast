/** Everything that falls out of a title, modelled by its shape and painted in its own colours. About as large as 0.3. */
import * as THREE from 'three';
import type { Form, Ingredient } from '../ingredients';
import { chance } from '../rules';
import { canvasOf, css, finer, lathe, merged, mix, place, pores, rounded, soft, textureOf, type Point } from './make';

const ball = (r: number, detail = 28) => new THREE.SphereGeometry(r, detail, Math.round(detail * 0.7));
const TAU = Math.PI * 2;
/** A sheet that is bent: `at` says where each place on it is, from 0 to 1 both ways. */
function sheet(at: (u: number, v: number) => [number, number, number], along = 14, across = 10) {
  const shape = new THREE.PlaneGeometry(1, 1, along, across), p = shape.getAttribute('position')!;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i) + 0.5, p.getY(i) + 0.5));
  shape.computeVertexNormals(); return shape;
}
const tube = (points: THREE.Vector3[], r: number, steps = 24, around = 10, thin?: (t: number) => number) => {
  const curve = new THREE.CatmullRomCurve3(points), shape = new THREE.TubeGeometry(curve, steps, r, around);
  if (thin) { const p = shape.getAttribute('position')!, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const t = Math.floor(i / (around + 1)) / steps, mid = curve.getPointAt(t); v.fromBufferAttribute(p, i).sub(mid).multiplyScalar(thin(t)).add(mid); p.setXYZ(i, v.x, v.y, v.z); } shape.computeVertexNormals(); }
  return shape;
};
const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A round slice: its rim, its white and its flesh, painted once and lit from behind. */
function slice(colour: string, second: string) {
  const { canvas, on } = canvasOf(512), next = chance(colour), mid = 256;
  const disc = (r: number, fill: string) => { on.fillStyle = fill; on.beginPath(); on.arc(mid, mid, r, 0, TAU); on.fill(); };
  disc(256, css(mix(colour, '#000', 0.06))); disc(236, css(mix(second, '#fffbe8', 0.75))); 
  const parts = 10;
  for (let i = 0; i < parts; i++) {
    on.save(); on.translate(mid, mid); on.rotate(i / parts * TAU + 0.1);
    const half = Math.PI / parts - 0.035; on.beginPath(); on.moveTo(20, 0); on.lineTo(Math.cos(half) * 205, Math.sin(half) * 205); on.quadraticCurveTo(232, 0, Math.cos(half) * 205, -Math.sin(half) * 205); on.closePath();
    on.lineJoin = 'round'; const g = on.createRadialGradient(0, 0, 10, 0, 0, 225); g.addColorStop(0, css(mix(second, '#fff', 0.25))); g.addColorStop(0.5, css(mix(colour, second, 0.35))); g.addColorStop(1, css(mix(colour, second, 0.08))); on.fillStyle = g; on.strokeStyle = g; on.lineWidth = 12; on.fill(); on.stroke(); on.clip();
    for (let j = 0; j < 60; j++) { const a = (next() - 0.5) * 2 * half, r = 50 + next() * 150, l = 14 + next() * 30; on.strokeStyle = next() > 0.5 ? 'rgba(255,255,255,.28)' : css(mix(colour, '#000', 0.1)) + '44'; on.lineWidth = 2 + next() * 5; on.lineCap = 'round'; on.beginPath(); on.moveTo(Math.cos(a) * r, Math.sin(a) * r); on.lineTo(Math.cos(a) * (r + l), Math.sin(a) * (r + l)); on.stroke(); }
    on.restore();
  }
  return textureOf(canvas, true);
}

const gloss = (more: THREE.MeshPhysicalMaterialParameters & { through?: number } = {}) => soft({ vertexColors: true, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18, side: THREE.DoubleSide, ...more });
type Built = { shape: THREE.BufferGeometry; skin: THREE.Material | THREE.Material[] };

const forms: Record<Form, (one: Ingredient) => Built> = {
  berry({ colour, second }) {
    if (new THREE.Color(colour).b > new THREE.Color(colour).r) {
      // Blue ones grow between needles, with a bloom on them.
      const parts: Parameters<typeof merged>[0] = [], next = chance(colour);
      for (let i = 0; i < 26; i++) { const a = next() * TAU, up = 0.05 + next() * 0.09, long = 0.13 + next() * 0.09, x = (next() - 0.5) * 0.24; const from = vec(x, 0.05, x * 0.3); parts.push({ shape: tube([from, from.clone().add(vec(Math.cos(a) * long * 0.5, up * 0.7, Math.sin(a) * long * 0.5)), from.clone().add(vec(Math.cos(a) * long, up, Math.sin(a) * long))], 0.0085, 8, 6, (at) => 1 - at * 0.8), colour: css(mix(second, '#9ac48a', next() * 0.5)) }); }
      parts.push({ shape: tube([vec(-0.2, 0.03, -0.05), vec(0, 0.06, 0), vec(0.19, 0.05, 0.06)], 0.011, 20, 8), colour: '#6b4a30' });
      for (const [x, y, z, r] of [[-0.09, 0.075, 0.09, 0.066], [0.05, 0.07, 0.12, 0.062], [0.13, 0.08, 0.01, 0.06], [-0.02, 0.15, 0.03, 0.064], [-0.14, 0.08, -0.05, 0.056]] as const) parts.push({ shape: ball(r, 26), colour: (at) => mix(colour, '#b9c6ee', 0.12 + 0.4 * Math.max(0, at.y / r) * (0.6 + next() * 0.15)), at: place(x, y, z, 0.3, next() * 6, 0.2) });
      return { shape: merged(parts), skin: gloss({ roughness: 0.5, clearcoat: 0.25, through: 0.15 }) };
    }
    // Two on their stalks.
    const stalk = css(mix(second, '#2b3a14', 0.25)), body = (at: THREE.Vector3) => mix(colour, '#ffffff', Math.max(0, at.y) * 0.35).lerp(new THREE.Color(colour).multiplyScalar(1.6), Math.max(0, at.x) * 2);
    const dent = (r: number) => { const shape = ball(r, 40), p = shape.getAttribute('position')!; for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i)) / r; if (p.getY(i) > 0) p.setY(i, p.getY(i) - r * 0.32 * Math.exp(-((d / 0.3) ** 2))); } shape.computeVertexNormals(); return shape; };
    const top = vec(0.02, 0.36, -0.03);
    return { skin: gloss({ roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, through: 0.22 }), shape: merged([
      { shape: dent(0.125), colour: body, at: place(-0.1, 0.12, 0.03, 0, 0, 0.12) }, { shape: dent(0.118), colour: body, at: place(0.115, 0.115, -0.02, 0, 0, -0.16) },
      { shape: tube([vec(-0.11, 0.2, 0.03), vec(-0.09, 0.3, 0.01), top], 0.0075), colour: stalk }, { shape: tube([vec(0.125, 0.195, -0.02), vec(0.1, 0.3, -0.03), top], 0.0075), colour: stalk }, { shape: ball(0.016, 10), colour: stalk, at: place(top.x, top.y, top.z) },
    ]) };
  },
  bramble({ colour, second }) {
    const parts: Parameters<typeof merged>[0] = [], next = chance(colour), light = new THREE.Color(colour);
    for (let row = 0; row < 7; row++) { const y = row / 6, r = 0.118 * Math.sin(Math.PI * (0.2 + y * 0.68)) ** 0.8, many = Math.max(5, Math.round(r * 105)); for (let i = 0; i < many; i++) { const a = (i + (row % 2) / 2) / many * TAU, tint = light.clone().multiplyScalar(0.8 + next() * 0.7); parts.push({ shape: ball(0.033 + next() * 0.004, 12), colour: tint, at: place(Math.cos(a) * r, 0.045 + y * 0.2, Math.sin(a) * r, 0, 0, 0, 1) }); } }
    parts.push({ shape: ball(0.04, 12), colour: light, at: place(0, 0.02, 0) }, { shape: ball(0.09, 14), colour: light.clone().multiplyScalar(0.4), at: place(0, 0.13, 0) });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; parts.push({ shape: sheet((u, v) => { const w = 0.032 * Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 0.7 * (1 - u * 0.4); return [u * 0.12, 0.018 * Math.sin(u * 3) - u * u * 0.03, (v - 0.5) * 2 * w]; }, 8, 4), colour: css(mix(second, '#eaffc8', 0.12)), at: place(0, 0.265, 0, 0, a, 0) }); }
    return { shape: merged(parts), skin: gloss({ roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, through: 0.22 }) };
  },
  leaf({ colour, second }) {
    const leaf = (long: number, wide: number) => sheet((u, v) => { const s = (v - 0.5) * 2, edge = Math.sin(Math.PI * Math.min(1, u ** 0.8 * 0.985 + 0.012)) ** 0.75, saw = 1 + 0.035 * Math.abs(((u * 13) % 1) - 0.5) * Math.abs(s) ** 4; return [u * long, long * (0.3 * Math.sin(u * 2.5) - 0.16 * u) + Math.abs(s) ** 1.3 * 0.028 * edge + 0.0035 * Math.sin((u - Math.abs(s) * 0.16) * 44) * Math.min(1, Math.abs(s) * 3) * edge, s * wide * edge * saw]; }, 60, 20);
    const shade = (at: THREE.Vector3) => mix(colour, second, Math.max(0, 0.45 - Math.abs(at.z) * 34) + 0.1 + 0.1 * Math.sin((at.x - Math.abs(at.z) * 0.9) * 180));
    const parts: Parameters<typeof merged>[0] = [];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 2 + Number(row === 0) * 2; i++) { const long = 0.25 - row * 0.06; parts.push({ shape: leaf(long, long * 0.3), colour: shade, at: place(0, 0.05 + row * 0.055, 0, 0, i / (row ? 2 : 4) * TAU + row * 0.9, 0.12 + row * 0.42) }); }
    parts.push({ shape: tube([vec(0.01, 0, 0), vec(0, 0.08, 0), vec(0, 0.17, 0)], 0.009), colour: css(mix(colour, '#26401c', 0.4)) });
    return { shape: merged(parts), skin: gloss({ roughness: 0.42, clearcoat: 0.35, through: 0.22 }) };
  },
  rose({ colour, second }) {
    // Cups in each other: the inner ones high and closed, the outer ones low and turned over at the rim.
    const parts: Parameters<typeof merged>[0] = [], next = chance('rose');
    for (let i = 0; i < 19; i++) { const ring = i / 18, wide = 0.02 + ring * 0.092, high = 0.155 - ring * 0.03, span = 2.5 - ring * 0.75, turn = i * 2.4 + next() * 0.3, wave = next() * 6;
      parts.push({ shape: sheet((u, v) => { const s = (v - 0.5) * 2, a = s * span / 2, to = u * (1 - 0.2 * Math.abs(s) ** 3.2), over = Math.max(0, to - 0.68), r = wide * (0.25 + 0.75 * Math.sin(Math.min(1, to * 1.15) * Math.PI / 2)) + over * over * 1.1 * (0.25 + ring) + 0.004 * Math.sin(s * 5 + wave) * to; return [Math.cos(a) * r, 0.015 + to * high - over * over * 0.55 * ring - ring * 0.012 + 0.005 * Math.sin(s * 4 + wave) * to, Math.sin(a) * r]; }, 14, 18), colour: (at) => { const up = at.y / high; return mix(new THREE.Color(colour).multiplyScalar(0.35 + 0.65 * Math.min(1, up * 0.9 + ring * 0.15)), second, Math.max(0, up - 0.72) * 2.6 * (0.35 + ring * 0.65)); }, at: place(0, 0, 0, 0, turn, 0) }); }
    for (let i = 0; i < 3; i++) parts.push({ shape: sheet((u, v) => { const s = (v - 0.5) * 2, w = 0.05 * Math.sin(Math.PI * u ** 0.8) ** 0.8; return [0.07 + u * 0.15, 0.02 + 0.03 * Math.sin(u * 3) + s * s * 0.012, s * w]; }, 16, 8), colour: '#4c7a3a', at: place(0, 0, 0, 0, i * 2.1 + 0.4, 0) });
    const shape = merged(parts); shape.applyMatrix4(place(0, 0.02, 0, 0.28, 0, 0.06, 1.2));
    return { shape, skin: gloss({ roughness: 0.55, clearcoat: 0.08, sheen: 0.6, sheenColor: new THREE.Color(second), sheenRoughness: 0.5, through: 0.12 }) };
  },
  blossom({ colour, second }) {
    const parts: Parameters<typeof merged>[0] = [], flower = (x: number, y: number, z: number, size: number, lean: number, turn: number) => {
      const at = place(x, y, z, 0, turn, lean, size);
      for (let i = 0; i < 5; i++) parts.push({ shape: sheet((u, v) => { const s = (v - 0.5) * 2, w = 0.062 * Math.sin(Math.PI * (0.1 + 0.8 * u ** 0.85)) ** 0.8, notch = u > 0.85 ? (u - 0.85) * 0.12 * (1 - Math.abs(s)) : 0; return [0.012 + u * 0.12 - notch, 0.028 * Math.sin(u * 2.4) + 0.012 * s * s, s * w]; }, 12, 8), colour: (p) => mix(second, colour, Math.min(1, Math.hypot(p.x, p.z) * 17 - 0.25)), at: at.clone().multiply(place(0, 0, 0, 0, i / 5 * TAU, 0)) });
      for (let i = 0; i < 5; i++) parts.push({ shape: ball(0.011, 8), colour: second, at: at.clone().multiply(place(Math.cos(i * 1.257 + 0.6) * 0.02, 0.022, Math.sin(i * 1.257 + 0.6) * 0.02)) });
      parts.push({ shape: ball(0.014, 8), colour: css(mix(second, '#a8d060', 0.4)), at: at.clone().multiply(place(0, 0.012, 0)) });
    };
    flower(0, 0.13, 0.02, 1.25, 0.05, 0); flower(-0.14, 0.07, 0.05, 0.9, 0.55, 1); flower(0.14, 0.075, 0.03, 0.95, -0.5, 2.2); flower(0.01, 0.06, -0.14, 0.85, 0, 0.6); flower(0.04, 0.05, 0.15, 0.7, -0.15, 1.6);
    for (const [x, z] of [[-0.12, 0.04], [0.12, 0.03], [0, 0.01], [0.01, -0.11]] as const) parts.push({ shape: tube([vec(0, 0, 0), vec(x * 0.6, 0.02, z * 0.6), vec(x, 0.065 + Number(!x) * 0.05, z)], 0.006, 12, 6), colour: '#6f9150' });
    return { shape: merged(parts), skin: gloss({ roughness: 0.45, clearcoat: 0.2, through: 0.22 }) };
  },
  citrus({ colour, second }) {
    const r = 0.2, wide = 0.055, side = rounded([[0, -wide / 2], [r, -wide / 2, 0.018], [r, wide / 2, 0.018], [0, wide / 2]], 5), shape = lathe(side as Point[], 64), p = shape.getAttribute('position')!, uv = shape.getAttribute('uv')!;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / r / 2, 0.5 + p.getZ(i) / r / 2);
    shape.computeVertexNormals(); shape.rotateX(1.15); shape.rotateZ(0.16); shape.translate(0, 0.19, 0);
    return { shape, skin: soft({ map: slice(colour, second), roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12, bumpMap: pores(), bumpScale: 0.3, through: 0.22 }) };
  },
  stick({ colour, second }) {
    /** Bark that has rolled itself in from both sides. */
    const roll = (long: number, r: number) => { const half = (way: number) => (s: number): [number, number] => { const a = s * 7.2, rr = r * (1 - 0.68 * s); return [Math.cos(a) * rr - r + 0.0, way * 0 + Math.sin(a) * rr]; }, bark = 0.0055; const side = (way: number, off: number) => sheet((u, v) => { const [x, y] = half(way)(v), a = v * 7.2; return [(u - 0.5) * long, y - Math.sin(a) * off, way * (-x + Math.cos(a) * off) ]; }, 10, 70), end = (way: number, at: number) => sheet((u, v) => { const [x, y] = half(way)(v), a = v * 7.2, off = u * bark; return [at * long / 2, y - Math.sin(a) * off, way * (-x + Math.cos(a) * off)]; }, 1, 70); return [1, -1].flatMap((way) => [side(way, 0), side(way, bark), end(way, 1), end(way, -1)]); };
    const thin = new THREE.Color(colour).getHSL({ h: 0, s: 0, l: 0 }).l < 0.15, next = chance(colour);
    if (thin) return { shape: merged([0, 1, 2].map((i) => ({ shape: tube([vec(-0.24, 0.02, 0), vec(-0.08, 0.035 + i * 0.01, 0.02 * (i - 1)), vec(0.1, 0.03, -0.01), vec(0.22, 0.05, 0.03), vec(0.25, 0.085, 0.02)], 0.017, 40, 10, (t) => Math.min(1, Math.min(t, 1 - t) * 9 + 0.25) * (1 + 0.12 * Math.sin(t * 50))), colour: () => mix(colour, second, next() * 0.35), at: place(0, i * 0.022, (i - 1) * 0.05, 0, (i - 1) * 0.4, 0) }))), skin: gloss({ roughness: 0.38, clearcoat: 0.6, through: 0.15 }) };
    return { shape: merged([0, 1, 2].flatMap((i) => roll(0.44 - i * 0.03, 0.036).map((shape, j) => ({ shape, colour: (at: THREE.Vector3) => mix(j % 4 > 1 ? second : colour, j % 4 ? second : '#6b3514', (0.5 + 0.5 * Math.sin(at.x * 34 + i + Math.sin(at.y * 260) * 1.4)) * 0.4).multiplyScalar(0.92 + next() * 0.12), at: place(i === 2 ? 0.015 : 0, i === 2 ? 0.1 : 0.04, i === 2 ? 0 : (i - 0.5) * 0.17, i * 0.35, (i - 1) * 0.2, i === 2 ? 0.02 : 0) })))), skin: gloss({ roughness: 0.62, clearcoat: 0.08, through: 0.15 }) };
  },
  anise({ colour, second }) {
    const parts: Parameters<typeof merged>[0] = [];
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, long = 0.19 + 0.015 * Math.sin(i * 2.7);
      const boat = sheet((u, v) => { const s = (v - 0.5) * 2, w = 0.046 * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.04)) ** 0.75, deep = 0.055 * Math.sin(Math.PI * Math.min(1, u + 0.06)) ** 0.7; return [0.012 + u * long, 0.05 - deep * (1 - Math.abs(s) ** 2.2) + u * u * 0.03, s * w]; }, 18, 12);
      parts.push({ shape: boat, colour: (at) => mix(colour, second, Math.max(0, (at.y - 0.02) * 11)), at: place(0, 0, 0, 0, a, 0) }, { shape: ball(0.021, 14), colour: '#8a3d12', at: place(Math.cos(-a) * 0.105, 0.045, Math.sin(-a) * 0.105, 0, a, 0, 1.45, 0.75, 0.95) }); }
    parts.push({ shape: ball(0.02, 10), colour, at: place(0, 0.035, 0) });
    const shape = merged(parts); shape.applyMatrix4(place(0, 0.05, 0, 0.42, 0.2, 0.1));
    return { shape, skin: gloss({ roughness: 0.4, clearcoat: 0.45, through: 0.2 }) };
  },
  bean({ colour, second }) {
    const parts: Parameters<typeof merged>[0] = [], next = chance(colour), bean = () => { const shape = ball(0.075, 44), p = shape.getAttribute('position')!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), wave = 0.006 * Math.sin(x * 40); let to = y * (y > 0 ? 0.52 : 0.72); if (y > 0) to -= 0.028 * Math.exp(-(((z + wave) / 0.0085) ** 2)); p.setXYZ(i, x * 1.32, to, z * 0.95); } shape.computeVertexNormals(); return shape; };
    const places: number[][] = [[-0.12, 0.05, 0.05, 0.1, 0.5, 0.1], [0.09, 0.05, 0.09, 0.2, -0.7, 0], [0.11, 0.05, -0.09, -0.1, 0.4, 0], [-0.07, 0.05, -0.11, 0, 1.6, 0], [0.0, 0.125, 0, 0.5, 0.25, 0.15], [-0.2, 0.05, -0.06, 0.4, 1.1, 0]];
    for (const [x, y, z, a, b, c] of places as [number, number, number, number, number, number][]) { const tint = mix(colour, second, next() * 0.35); parts.push({ shape: bean(), colour: (at) => tint.clone().lerp(new THREE.Color('#0a0402'), at.y > 0 && Math.abs(at.z) < 0.011 ? 0.75 : 0), at: place(x, y, z, a, b, c) }); }
    return { shape: merged(parts), skin: gloss({ roughness: 0.34, clearcoat: 0.55, through: 0.12 }) };
  },
  chilli({ colour, second }) {
    const one = (turn: number, y: number, z: number, size: number) => { const at = place(0, y, z, 0, turn, 0, size); return [
      { shape: tube([vec(-0.2, 0.05, 0), vec(-0.1, 0.05, 0.03), vec(0.05, 0.045, 0.03), vec(0.17, 0.05, -0.02), vec(0.24, 0.085, -0.07)], 0.05, 60, 18, (t) => (Math.min(1, t * 9 + 0.35) * (1 - t ** 2.2)) * (1 + 0.05 * Math.sin(t * 24)) + 0.03), colour: (p: THREE.Vector3) => mix(colour, '#ff6a2a', Math.max(0, p.y - 0.05) * 4), at },
      { shape: lathe(finer([[0, 0.01], [0.03, 0.006], [0.047, -0.012], [0.05, -0.034]], 0.01), 20), colour: second, at: at.clone().multiply(place(-0.205, 0.05, 0, 0, 0, 1.6)) }, { shape: tube([vec(-0.205, 0.05, 0), vec(-0.25, 0.06, -0.01), vec(-0.29, 0.09, -0.02)], 0.011, 14, 8), colour: second, at },
    ]; };
    return { shape: merged([...one(0.15, 0, 0.05, 1), ...one(-0.35, 0.01, -0.07, 0.9)]), skin: gloss({ roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06, through: 0.22 }) };
  },
  crystal({ colour, second }) {
    const parts: Parameters<typeof merged>[0] = [], next = chance(colour);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.028 * Math.sqrt(i) * 1.55, size = 0.085 - i * 0.0028 + next() * 0.02, cube = new THREE.BoxGeometry(size, size, size).toNonIndexed(); cube.computeVertexNormals(); const tint = mix(colour, second, next()); parts.push({ shape: cube, colour: tint, at: place(Math.cos(a) * r, size * 0.55 + Math.max(0, 0.075 - r * 0.8), Math.sin(a) * r, next() * 1.2, next() * 3, next() * 1.2) }); }
    return { shape: merged(parts), skin: soft({ vertexColors: true, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, transparent: true, opacity: 0.86, through: 0.22, iridescence: 0.35 }) };
  },
  comb({ colour, second }) {
    const parts: Parameters<typeof merged>[0] = [], r = 0.052, wall = 0.009, hex = new THREE.Shape(), hole = new THREE.Path(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; hex[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); hole[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (r - wall), Math.sin(a) * (r - wall)); } hex.closePath(); hole.closePath(); hex.holes.push(hole);
    const next = chance('comb');
    for (let q = -2; q <= 2; q++) for (let s = -2; s <= 2; s++) { if (Math.abs(q + s) > 2) continue; const x = r * Math.sqrt(3) * (q + s / 2), y = r * 1.5 * s; const cell = new THREE.ExtrudeGeometry(hex, { depth: 0.09, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 2 }); parts.push({ shape: cell, colour: css(mix(colour, '#a85c08', 0.25)), at: place(x, y, 0) }); const full = 0.05 + next() * 0.035; parts.push({ shape: new THREE.SphereGeometry(r * 0.94, 18, 8, 0, TAU, 0, Math.PI / 2), colour: css(mix(colour, second, next() * 0.7)), at: place(x, y, full, Math.PI / 2, 0, 0, 0.9, 0.35, 0.9) }); }
    const shape = merged(parts); shape.applyMatrix4(place(0, 0.17, 0, -0.55, 0.15, 0.05));
    return { shape, skin: gloss({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, through: 0.22 }) };
  },
  pearl({ colour, second }) {
    const parts: Parameters<typeof merged>[0] = [], next = chance('pearls');
    for (const [x, y, z, r] of [[-0.1, 0.08, 0.05, 0.08], [0.07, 0.068, 0.09, 0.068], [0.1, 0.085, -0.06, 0.085], [-0.06, 0.06, -0.1, 0.06], [0.0, 0.17, 0.0, 0.072], [-0.19, 0.04, -0.03, 0.04], [0.18, 0.035, 0.05, 0.035]] as const) parts.push({ shape: ball(r, 32), colour: css(mix(colour, second, next() * 0.4)), at: place(x, y, z) });
    return { shape: merged(parts), skin: gloss({ roughness: 0.16, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420, through: 0.3 }) };
  },
  nut({ colour, second }) {
    const parts: Parameters<typeof merged>[0] = [], next = chance('nut'), nut = () => lathe(finer([[0, 0], [0.05, 0.004], [0.066, 0.02], [0.082, 0.058], [0.078, 0.098], [0.052, 0.136], [0.02, 0.158], [0, 0.168]], 0.012), 40);
    for (const [x, z, a, b, y] of [[-0.1, 0.06, 0.5, 0.3, 0], [0.09, 0.08, 1.35, -0.8, 0.06], [0.06, -0.1, -0.4, 0, 0], [-0.1, -0.09, 1.2, 2.2, 0.06], [0.0, 0.0, 0.15, 0, 0.1]] as const) parts.push({ shape: nut(), colour: (at) => at.y < 0.024 ? mix(second, '#fff', 0.12) : mix(colour, second, 0.3 * (0.5 + 0.5 * Math.sin(Math.atan2(at.z, at.x) * 13)) * Math.max(0, 1 - Math.abs(at.y - 0.07) * 11) + next() * 0.06), at: place(x, y, z, a, b, 0) });
    return { shape: merged(parts), skin: gloss({ roughness: 0.36, clearcoat: 0.5, through: 0.2 }) };
  },
  thread({ colour, second }) {
    const parts: Parameters<typeof merged>[0] = [], next = chance('saffron');
    for (let i = 0; i < 34; i++) { const a = next() * TAU, r = next() * 0.06, bend = () => (next() - 0.5) * 0.12; const from = vec(Math.cos(a) * r, 0.015 + next() * 0.06, Math.sin(a) * r), to = next() * TAU, long = 0.1 + next() * 0.08; const end = from.clone().add(vec(Math.cos(to) * long, 0.01 + next() * 0.07, Math.sin(to) * long)); parts.push({ shape: tube([from, from.clone().lerp(end, 0.5).add(vec(bend(), Math.abs(bend()), bend())), end], 0.007, 16, 6, (t) => 0.6 + t * t * 1.3), colour: (at) => mix(second, colour, Math.min(1, at.distanceTo(from) * 9)).lerp(new THREE.Color('#a81a06'), next() * 0.3) }); }
    return { shape: merged(parts), skin: gloss({ roughness: 0.42, clearcoat: 0.3, through: 0.22 }) };
  },
};

const built = new Map<string, Built>();
/** One of it. All of the same kind share their shape and their skin. */
export function fruit(what: Ingredient, size = 1): THREE.Mesh {
  let one = built.get(what.id);
  if (!one) built.set(what.id, (one = forms[what.form](what)));
  const mesh = new THREE.Mesh(one.shape, one.skin); mesh.castShadow = mesh.receiveShadow = true; mesh.scale.setScalar(size); mesh.name = what.id;
  return mesh;
}
