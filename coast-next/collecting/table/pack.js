// A pack: a pouch of printed foil, welded at both ends. Its top strip comes off under a hand, from the left to the right.
import * as THREE from 'three';
import { sheet, tex } from '../../../renderers/awards/print-studio.js';
import { picture } from './print.js';

/** Measured against a card that is 1.4 wide and 1.96 high. */
export const pack = { w: 1.66, h: 2.62, tear: 0.3 };
const ACROSS = 144, DOWN = 96, half = pack.w / 2, high = pack.h / 2;
const W = 830, H = 1310;
const noise = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
const smooth = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (noise(i, j) * (1 - a) + noise(i + 1, j) * a) * (1 - b) + (noise(i, j + 1) * (1 - a) + noise(i + 1, j + 1) * a) * b; };
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Where it tears, never quite straight. */
const tearAt = (x) => high - pack.tear + 0.018 * (smooth(x * 9 + 40, 2) - 0.5) + 0.010 * (noise(Math.round(x * 60), 5) - 0.5);
/** Both ends are cut in teeth. */
const tooth = (x) => 0.022 * Math.abs(((x / pack.w + 0.5) * 36) % 1 - 0.5) * 2;

/** How far the foil stands off the middle: full in the middle, welded flat at the ends, creased on the way there. */
function swell(x, y) {
  const u = x / half, end = Math.min(high - Math.abs(y), high), body = step(0.17, 0.95, end);
  const side = Math.pow(Math.max(0, 1 - u * u * u * u), 0.7);
  const crease = (smooth(x * 9 + 7, y > 0 ? 1 : 9) - 0.5) * 0.065 * step(0.14, 0.3, end) * step(1.0, 0.28, end);
  const soft = (smooth(x * 2.6 + 3, y * 2.2 + 8) - 0.5) * 0.05 * body;
  return Math.max(0.006, 0.012 + side * (0.135 * body + crease + soft));
}
const flat = { rows: DOWN, from: (x) => -high + tooth(x), to: tearAt };
function surface(rows, from, to, side) {
  const at = new Float32Array((ACROSS + 1) * (rows + 1) * 3), uv = new Float32Array((ACROSS + 1) * (rows + 1) * 2), index = [];
  for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= ACROSS; i++, k++) {
    const x = (i / ACROSS - 0.5) * pack.w, y0 = from(x), y = y0 + (to(x) - y0) * (j / rows), pinch = 1 - 0.028 * Math.sin(Math.PI * (y / pack.h + 0.5));
    at.set([x * pinch, y, side * swell(x, y)], k * 3);
    uv.set([side > 0 ? x / pack.w + 0.5 : 0.5 - x / pack.w, y / pack.h + 0.5], k * 2);
    if (i < ACROSS && j < rows) { const a = k, b = k + 1, c = k + ACROSS + 1, d = c + 1; index.push(...(side > 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d])); }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(at, 3)); shape.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals();
  return shape;
}

let bumps;
/** Crimped ends and a skin that has been handled. The same on every pack. */
function bump() {
  if (bumps) return bumps;
  const g = sheet(W, H); g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
  g.filter = 'blur(5px)';
  for (let i = 0; i < 90; i++) { g.strokeStyle = i % 2 ? '#8b8b8b' : '#757575'; g.lineWidth = 3 + noise(i, 1) * 7; const x = noise(i, 2) * W, y = noise(i, 3) * H, a = noise(i, 4) * 7, l = 40 + 130 * noise(i, 5); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 14, y + Math.sin(a) * l * 0.5 - 12, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  g.filter = 'none';
  for (const y of [18, H - 18 - 62]) for (let x = 0; x < W; x += 9) { const line = g.createLinearGradient(x, 0, x + 9, 0); line.addColorStop(0, '#404040'); line.addColorStop(0.5, '#d8d8d8'); line.addColorStop(1, '#404040'); g.fillStyle = line; g.fillRect(x, y, 9, 62); }
  bumps = tex(g, false); return bumps;
}
/** What is printed on it: the picture, the name of the show and what is inside. */
async function print({ art, logo, title, tint, says, seal }) {
  const [scene, name] = await Promise.all([picture(art), logo ? picture(logo) : undefined, document.fonts.load('800 40px Inter')]);
  const g = sheet(W, H), scale = Math.max(W / scene.width, H / scene.height);
  g.drawImage(scene, (W - scene.width * scale) / 2, (H - scene.height * scale) / 2, scene.width * scale, scene.height * scale);
  const shade = g.createLinearGradient(0, H * 0.45, 0, H); shade.addColorStop(0, '#05080f00'); shade.addColorStop(0.55, '#05080fb0'); shade.addColorStop(1, '#05080ff0'); g.fillStyle = shade; g.fillRect(0, 0, W, H);
  for (const [y, h] of [[0, 150], [H - 98, 98]]) { g.fillStyle = tint; g.fillRect(0, y, W, h); }
  g.fillStyle = '#ffffff'; g.fillRect(0, 150, W, 5); g.fillRect(0, H - 103, W, 5);
  if (name) g.drawImage(name, W * 0.03, H * 0.70 - W * 0.47, W * 0.94, W * 0.94);
  g.textAlign = 'center'; g.fillStyle = '#ffffff';
  if (!name) { g.font = '800 104px Inter'; for (const [i, line] of (title ?? '').split('\n').entries()) g.fillText(line, W / 2, H * 0.62 + i * 104); }
  g.font = '700 38px Inter'; g.fillText(says, W / 2, H - 152);
  if (seal) { g.save(); g.translate(W * 0.78, H * 0.235); g.rotate(0.2); g.fillStyle = '#ffd45e'; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 20 * Math.PI, r = i % 2 ? 106 : 118; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.fillStyle = '#20160a'; g.font = '800 36px Inter'; g.fillText(seal[0], 0, -6); g.fillText(seal[1], 0, 36); g.restore(); }
  return tex(g);
}

export async function makePack(what) {
  const map = await print(what), group = new THREE.Group();
  const outside = new THREE.MeshPhysicalMaterial({ map, metalness: 0.7, roughness: 0.4, bumpMap: bump(), bumpScale: 2.4, clearcoat: 0.35, clearcoatRoughness: 0.34, envMapIntensity: 0.95 });
  const plain = sheet(8, 8); plain.fillStyle = what.tint; plain.fillRect(0, 0, 8, 8);
  const behind = outside.clone(); behind.map = tex(plain);
  const inside = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.95, roughness: 0.42, side: THREE.BackSide });
  const parts = { body: new THREE.Group(), strip: new THREE.Group() }, faces = { body: [], strip: [] };
  for (const part of ['body', 'strip']) for (const side of [1, -1]) {
    const shape = part === 'body' ? surface(flat.rows, flat.from, flat.to, side) : surface(10, tearAt, (x) => high - tooth(x), side);
    shape.userData = { rest: shape.attributes.position.array.slice(), side };
    parts[part].add(new THREE.Mesh(shape, side > 0 ? outside : behind), new THREE.Mesh(shape, inside)); faces[part].push(shape);
  }
  group.add(parts.body, parts.strip);
  let last = -1;
  /** `share` is how far along it is torn, from 0 to 1. The strip rolls up and away behind the hand. */
  function tear(share) {
    if (share === last) return; last = share;
    const front = -half - 0.02 + share * (pack.w + 0.04), r = 0.26;
    for (const shape of faces.strip) {
      const { rest } = shape.userData, at = shape.attributes.position.array;
      for (let k = 0; k < rest.length; k += 3) {
        const s = front - rest[k]; if (s <= 0) { at[k] = rest[k]; at[k + 1] = rest[k + 1]; at[k + 2] = rest[k + 2]; continue; }
        const a = Math.min(s / r, 2.15), over = Math.max(0, s - r * 2.15), z = rest[k + 2];
        at[k] = front - Math.sin(a) * (r - z) - Math.cos(a) * over; at[k + 1] = rest[k + 1] + 0.32 * s * step(0, 0.9, s); at[k + 2] = z * Math.cos(a) + (1 - Math.cos(a)) * r + Math.sin(a) * over;
      }
      shape.attributes.position.needsUpdate = true; shape.computeVertexNormals();
    }
    for (const shape of faces.body) {
      const { rest, side } = shape.userData, at = shape.attributes.position.array;
      for (let k = 0; k < rest.length; k += 3) { const gone = step(0, 0.5, front - rest[k]), near = step(high - 1.1, high - pack.tear, rest[k + 1]); at[k + 2] = rest[k + 2] + side * 0.085 * gone * near * Math.pow(Math.max(0, 1 - (rest[k] / half) ** 4), 0.6); }
      shape.attributes.position.needsUpdate = true; shape.computeVertexNormals();
    }
  }
  const dispose = () => { for (const shape of [...faces.body, ...faces.strip]) shape.dispose(); for (const one of [outside, behind, inside]) { one.map?.dispose(); one.dispose(); } };
  return { group, strip: parts.strip, body: parts.body, tear, dispose };
}
