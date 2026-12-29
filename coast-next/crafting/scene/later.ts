/** What stands in the places that open later: a cup, a still and a flask. */
import * as THREE from 'three';
import { chance } from '../rules';
import { canvasOf, finer, glass, lathe, liquid, rounded, soft, strokes, textureOf } from './make';

const shown = (all: THREE.Group) => { all.traverse((one) => { if (one instanceof THREE.Mesh) one.castShadow = one.receiveShadow = true; }); return all; };
const pipe = (points: [number, number, number][], r: number, skin: THREE.Material, steps = 80) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((at) => new THREE.Vector3(...at))), steps, r, 20), skin);

export function cup() {
  const all = new THREE.Group(), china = soft({ color: '#ece6dc', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, through: 0.05 }), gold = new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.2 });
  const saucer = new THREE.Mesh(lathe(finer(rounded([[0, 0.01], [0.24, 0.01, 0.03], [0.58, 0.085, 0.03], [0.572, 0.1, 0.01], [0.3, 0.04, 0.05], [0, 0.035]], 6), 0.03), 128), china), body = new THREE.Mesh(lathe(finer(rounded([[0, 0.04], [0.17, 0.04, 0.01], [0.16, 0.075, 0.02], [0.34, 0.24, 0.2], [0.4, 0.56, 0.05], [0.388, 0.568, 0.008], [0.375, 0.55], [0.32, 0.25, 0.18], [0, 0.1]], 10), 0.025), 128), china);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.394, 0.006, 10, 160), gold); ring.rotation.x = Math.PI / 2; ring.position.y = 0.567; const line = new THREE.Mesh(new THREE.TorusGeometry(0.576, 0.0055, 10, 160), gold); line.rotation.x = Math.PI / 2; line.position.y = 0.094;
  // Milk drawn into it: a leaf, as whoever makes it would.
  const { canvas, on } = canvasOf(512); const g = on.createRadialGradient(256, 256, 60, 256, 256, 256); g.addColorStop(0, '#8a4f22'); g.addColorStop(0.8, '#6b3512'); g.addColorStop(1, '#3a1a08'); on.fillStyle = g; on.fillRect(0, 0, 512, 512); on.strokeStyle = '#f6e4c4'; on.lineCap = 'round'; on.filter = 'blur(2px)';
  for (let i = 0; i < 6; i++) { on.lineWidth = 21 - i * 1.6; const w = 150 - i * 21, y = 355 - i * 47; on.beginPath(); on.moveTo(256 - w, y - 26); on.bezierCurveTo(256 - w * 0.6, y + 40, 256 - 20, y + 44, 256, y - 8); on.bezierCurveTo(276, y + 44, 256 + w * 0.6, y + 40, 256 + w, y - 26); on.stroke(); } on.lineWidth = 7; on.strokeStyle = '#7a4019'; on.beginPath(); on.moveTo(256, 420); on.lineTo(256, 92); on.stroke();
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.372, 96), soft({ map: textureOf(canvas, true), roughness: 0.35, clearcoat: 0.5, through: 0.1 })); top.rotation.x = -Math.PI / 2; top.position.y = 0.515;
  all.add(saucer, body, ring, line, top, pipe([[0.36, 0.47, 0], [0.5, 0.5, 0], [0.6, 0.4, 0], [0.52, 0.26, 0], [0.33, 0.24, 0]], 0.034, china)); return shown(all);
}
export function still() {
  const all = new THREE.Group(), copper = new THREE.MeshPhysicalMaterial({ color: '#d5784a', metalness: 1, roughness: 0.24, bumpMap: strokes(), bumpScale: 0.25, clearcoat: 0.35, clearcoatRoughness: 0.2 }), brass = new THREE.MeshStandardMaterial({ color: '#dcae52', metalness: 1, roughness: 0.22 });
  all.add(new THREE.Mesh(lathe(finer(rounded([[0, 0.06], [0.42, 0.06, 0.06], [0.5, 0.34, 0.18], [0.44, 0.62, 0.12], [0.2, 0.74, 0.06], [0.17, 0.82, 0.05], [0.27, 0.94, 0.12], [0.2, 1.12, 0.1], [0.075, 1.24, 0.08], [0.06, 1.36]], 12), 0.025), 144), copper), pipe([[0, 1.3, 0], [0.02, 1.5, 0], [0.2, 1.6, 0], [0.55, 1.42, 0], [0.92, 1.05, 0], [0.95, 0.9, 0]], 0.055, copper, 120));
  const spiral: [number, number, number][] = Array.from({ length: 90 }, (_, i) => [0.95 + Math.cos(i / 90 * Math.PI * 8 + Math.PI) * 0.17 + 0.17 * Math.max(0, 1 - i / 6), 0.9 - i / 90 * 0.62, Math.sin(i / 90 * Math.PI * 8 + Math.PI) * 0.17]); all.add(pipe(spiral, 0.021, copper, 500));
  for (const [y, r] of [[0.62, 0.44], [0.79, 0.182], [1.24, 0.08], [0.08, 0.44]] as const) { const hoop = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 12, 140), brass); hoop.rotation.x = Math.PI / 2; hoop.position.y = y; all.add(hoop); }
  for (let i = 0; i < 16; i++) { const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8), brass), a = i / 16 * Math.PI * 2; rivet.position.set(Math.cos(a) * 0.478, 0.52, Math.sin(a) * 0.478); all.add(rivet); }
  for (let i = 0; i < 3; i++) { const foot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), brass), a = i / 3 * Math.PI * 2 + 0.5; foot.position.set(Math.cos(a) * 0.34, 0.045, Math.sin(a) * 0.34); all.add(foot); }
  const vessel = new THREE.Mesh(lathe(finer(rounded([[0, 0], [0.13, 0, 0.02], [0.14, 0.2, 0.05], [0.05, 0.26, 0.03], [0.055, 0.31]], 6), 0.02), 64), glass('#ffffff', { attenuationDistance: 3 })), wet = new THREE.Mesh(lathe(finer([[0, 0.012], [0.118, 0.014], [0.124, 0.1], [0, 0.1]], 0.02), 48), liquid('#d98a2a', 1)); vessel.position.set(1.12, 0, 0); wet.position.copy(vessel.position); all.add(vessel, wet); all.position.x = -0.35; const out = new THREE.Group(); out.add(all); return shown(out);
}
export function flask() {
  const all = new THREE.Group(), skin = glass('#f0eaff', { attenuationDistance: 3, thickness: 0.05 }), round = finer(rounded([[0, 0], [0.16, 0.0, 0.05], [0.47, 0.18, 0.2], [0.47, 0.6, 0.24], [0.1, 0.82, 0.1], [0.095, 1.2, 0.02], [0.13, 1.225, 0.01], [0.125, 1.25]], 14), 0.025), drink = liquid('#8a4fe8', 1); drink.uniforms.glow.value = 1.35;
  const inner = round.filter(([, y]) => y < 0.5).map(([r, y]): [number, number] => [Math.max(0, r - 0.024), Math.max(0.024, y)]); inner.push([0, inner.at(-1)![1]]);
  all.add(new THREE.Mesh(lathe(round, 144), skin), new THREE.Mesh(lathe(inner, 96), drink), new THREE.Mesh(lathe(finer(rounded([[0.07, 1.16], [0.092, 1.24], [0.11, 1.36, 0.02], [0, 1.37]], 5), 0.02), 48), soft({ color: '#b98a58', roughness: 0.9, through: 0.06 })));
  const next = chance('flask'); for (let i = 0; i < 40; i++) { const star = new THREE.Mesh(new THREE.SphereGeometry(0.004 + next() * 0.008, 10, 8), new THREE.MeshBasicMaterial({ color: next() > 0.5 ? '#ffe9a8' : '#e6d2ff' })), a = next() * 7, y = 0.08 + next() * 0.4, r = 0.24 + 0.2 * Math.sin(Math.PI * Math.min(1, y / 0.7)); star.position.set(Math.cos(a) * r, y, Math.sin(a) * r); all.add(star); }
  const small = new THREE.Group(), cone = finer(rounded([[0, 0], [0.24, 0, 0.04], [0.07, 0.42, 0.08], [0.066, 0.58, 0.01], [0.085, 0.6]], 10), 0.02), wet = cone.filter(([, y]) => y < 0.2).map(([r, y]): [number, number] => [Math.max(0, r - 0.018), Math.max(0.018, y)]); wet.push([0, wet.at(-1)![1]]); small.add(new THREE.Mesh(lathe(cone, 96), skin), new THREE.Mesh(lathe(wet, 64), liquid('#2fc79a', 1))); small.position.set(0.72, 0, 0.18); all.add(small);
  return shown(all);
}
