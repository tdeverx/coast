/** What everything on the table is shaped and painted with. */
import * as THREE from 'three';
import { chance } from '../rules';

export type Point = [radius: number, height: number];
/** A line with round corners through points: `r` is how round each one is. */
export function rounded(points: [r: number, y: number, round?: number][], steps = 6): Point[] {
  const out: Point[] = [];
  points.forEach(([x, y, round = 0], i) => {
    const before = points[i - 1], after = points[i + 1];
    if (!round || !before || !after) { out.push([x, y]); return; }
    const a = new THREE.Vector2(before[0] - x, before[1] - y), b = new THREE.Vector2(after[0] - x, after[1] - y);
    const cut = Math.min(round, a.length() / 2, b.length() / 2); a.setLength(cut); b.setLength(cut);
    for (let s = 0; s <= steps; s++) { const t = s / steps, k = (1 - t) ** 2, l = t ** 2; out.push([x + a.x * k + b.x * l, y + a.y * k + b.y * l]); }
  });
  return out;
}
/** A line drawn finer, so that light runs over it evenly. */
export function finer(points: Point[], longest = 0.05): Point[] {
  return points.flatMap((here, i) => { const next = points[i + 1]; if (!next) return [here]; const n = Math.max(1, Math.ceil(Math.hypot(next[0] - here[0], next[1] - here[1]) / longest)); return Array.from({ length: n }, (_, s): Point => [here[0] + (next[0] - here[0]) * s / n, here[1] + (next[1] - here[1]) * s / n]); });
}
export const lathe = (points: Point[], around = 96, start = 0, length = Math.PI * 2) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), around, start, length);

/** Several shapes as one, each in its own colour, so a whole berry is one draw. */
export function merged(parts: { shape: THREE.BufferGeometry; colour?: THREE.ColorRepresentation | ((at: THREE.Vector3, normal: THREE.Vector3) => THREE.Color); at?: THREE.Matrix4 }[]): THREE.BufferGeometry {
  const places: number[] = [], normals: number[] = [], colours: number[] = [], index: number[] = [], uvs: number[] = [], v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
  for (const { shape, colour = '#fff', at } of parts) {
    const from = places.length / 3, p = shape.getAttribute('position')!, q = shape.getAttribute('normal')!, uv = shape.getAttribute('uv'), turn = at && new THREE.Matrix3().getNormalMatrix(at);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); n.fromBufferAttribute(q, i);
      if (typeof colour === 'function') c.copy(colour(v, n)); else c.set(colour);
      if (at) { v.applyMatrix4(at); n.applyMatrix3(turn!).normalize(); }
      places.push(v.x, v.y, v.z); normals.push(n.x, n.y, n.z); colours.push(c.r, c.g, c.b); uvs.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
    }
    const flips = at ? at.determinant() < 0 : false, ids = shape.index ? [...shape.index.array] : Array.from({ length: p.count }, (_, i) => i);
    for (let i = 0; i < ids.length; i += 3) index.push(from + ids[i]!, from + ids[i + (flips ? 2 : 1)]!, from + ids[i + (flips ? 1 : 2)]!);
  }
  const all = new THREE.BufferGeometry();
  all.setAttribute('position', new THREE.Float32BufferAttribute(places, 3)); all.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  all.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3)); all.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); all.setIndex(index);
  return all;
}
export const place = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

export const mix = (a: THREE.ColorRepresentation, b: THREE.ColorRepresentation, much: number) => new THREE.Color(a).lerp(new THREE.Color(b), much);
export const css = (colour: THREE.Color) => `#${colour.getHexString()}`;
export const canvasOf = (width: number, height = width) => { const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; return { canvas, on: canvas.getContext('2d', { willReadFrequently: true })! }; };
export function textureOf(canvas: HTMLCanvasElement, colour = false) { const made = new THREE.CanvasTexture(canvas); made.wrapS = made.wrapT = THREE.RepeatWrapping; made.anisotropy = 8; if (colour) made.colorSpace = THREE.SRGBColorSpace; return made; }

/** Even noise that has no seam. */
export function noise(size: number, cells: number, seed: string, layers = 4) {
  const next = chance(seed), out = new Float32Array(size * size); let sum = 0;
  for (let layer = 0; layer < layers; layer++) {
    const many = cells * 2 ** layer, grid = Float32Array.from({ length: many * many }, next), weight = 0.5 ** layer; sum += weight;
    const at = (x: number, y: number) => grid[(y % many) * many + (x % many)]!, ease = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size * many, v = y / size * many, i = Math.floor(u), j = Math.floor(v), s = ease(u - i), t = ease(v - j);
      out[y * size + x]! += weight * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t);
    }
  }
  return out.map((one) => one / sum);
}
function painted(size: number, value: (i: number) => number) { const { canvas, on } = canvasOf(size), data = on.createImageData(size, size); for (let i = 0; i < size * size; i++) { data.data.fill(Math.max(0, Math.min(255, value(i) * 255)), i * 4, i * 4 + 3); data.data[i * 4 + 3] = 255; } on.putImageData(data, 0, 0); return canvas; }

const kept = new Map<string, THREE.Texture>();
const once = (name: string, make: () => THREE.Texture) => { let one = kept.get(name); if (!one) kept.set(name, (one = make())); return one; };
/** Crumbs: holes of every size in something soft. */
export const crumbs = () => once('crumbs', () => {
  const size = 512, soft = noise(size, 24, 'crumb', 3), next = chance('holes'), { canvas, on } = { canvas: painted(size, (i) => 0.62 + soft[i]! * 0.3), on: undefined };
  void on; const draw = canvas.getContext('2d')!;
  for (let i = 0; i < 1500; i++) { const x = next() * size, y = next() * size, r = 1 + next() ** 3 * 9; for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) { const fade = draw.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); fade.addColorStop(0, 'rgba(0,0,0,.75)'); fade.addColorStop(0.7, 'rgba(0,0,0,.35)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); draw.fillStyle = fade; draw.beginPath(); draw.arc(x + dx, y + dy, r, 0, 7); draw.fill(); } }
  return textureOf(canvas);
});
/** Cream drawn round with a knife. */
export const strokes = () => once('strokes', () => { const size = 512, a = noise(size, 4, 'cream', 2), next = chance('knife'), lines = Float32Array.from({ length: size }, () => next()); return textureOf(painted(size, (i) => { const y = Math.floor(i / size), x = i % size, at = (y + a[i]! * 40) % size, j = Math.floor(at); const v = lines[j]! * (1 - at % 1) + lines[(j + 1) % size]! * (at % 1); void x; return 0.45 + 0.2 * v + 0.3 * a[i]!; })); });
/** Fine grain, for paper, skins and wood. */
export const grain = () => once('grain', () => { const a = noise(256, 64, 'grain', 2); return textureOf(painted(256, (i) => a[i]!)); });
export const pores = () => once('pores', () => { const size = 256, { canvas, on } = canvasOf(size); on.fillStyle = '#999'; on.fillRect(0, 0, size, size); const next = chance('pores'); for (let i = 0; i < 700; i++) { const x = next() * size, y = next() * size, r = 2 + next() * 3; const g = on.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#444'); g.addColorStop(1, '#44444400'); on.fillStyle = g; on.fillRect(x - r, y - r, 2 * r, 2 * r); } return textureOf(canvas); });
export const wood = () => once('wood', () => { const size = 512, a = noise(size, 3, 'wood', 4), { canvas, on } = canvasOf(size), data = on.createImageData(size, size); for (let i = 0; i < size * size; i++) { const x = i % size, y = Math.floor(i / size), v = 0.5 + 0.5 * Math.sin((x / size * 14 + a[i]! * 5) * Math.PI * 2) * 0.35 + (a[(y * 3 % size) * size + x]! - 0.5) * 0.7; const c = mix('#2a160c', '#9a6236', Math.max(0, Math.min(1, v))).convertLinearToSRGB(); data.data.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4); } on.putImageData(data, 0, 0); return textureOf(canvas, true); });

/** A body that lets some light through, like cream or fruit: its shaded side keeps a warm share of its colour. */
export function soft(options: THREE.MeshPhysicalMaterialParameters & { through?: number }) {
  const { through = 0.14, ...rest } = options, material = new THREE.MeshPhysicalMaterial(rest);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      { vec3 v = normalize(vViewPosition); float rim = pow(1.0 - saturate(dot(normal, v)), 2.0); outgoingLight += diffuseColor.rgb * ${through.toFixed(3)} * (0.35 + 0.9 * rim); }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `soft-${through}`;
  return material;
}
/** Something to drink. Glass over it can only bend what is solid, so it is, and gets its depth from here: dark where one looks through a lot of it, lit at the sides. */
export function liquid(colour: THREE.ColorRepresentation, clear = 0.6) {
  const uniforms = { deep: { value: new THREE.Color() }, light: { value: new THREE.Color() }, clear: { value: clear }, glow: { value: 1 } };
  const material = new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 0.08, metalness: 0, envMapIntensity: 0.5 });
  const paint = (to: THREE.ColorRepresentation) => { const c = new THREE.Color(to), hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); uniforms.deep.value.setHSL(hsl.h, Math.min(1, hsl.s * 1.15), hsl.l * 0.42); uniforms.light.value.setHSL(hsl.h + 0.012, Math.min(1, hsl.s * 1.05), Math.min(0.85, hsl.l * 1.25 + 0.05)); };
  paint(colour);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying float vHigh; void main() { vHigh = uv.y;').replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\n');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform vec3 deep; uniform vec3 light; uniform float clear; uniform float glow; varying float vHigh; void main() {').replace('#include <opaque_fragment>', `
      { vec3 v = normalize(vViewPosition); float through = saturate(dot(normal, v)); vec3 s = normalize(cross(v, vec3(0.0, 1.0, 0.0))); float across = dot(normal, -s);
        vec3 body = mix(deep * 0.55, mix(deep, light, 0.62), pow(through, 0.9));
        body += light * (0.75 * exp(-pow((across + 0.66) / 0.13, 2.0)) + 0.4 * exp(-pow((across - 0.72) / 0.2, 2.0)) + 0.22 * exp(-pow((across + 0.1) / 0.4, 2.0))) * clear;
        body *= 0.75 + 0.5 * smoothstep(0.0, 0.25, through);
        outgoingLight += body * glow * (0.62 + 0.38 * vHigh); }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'liquid';
  return Object.assign(material, { paint, uniforms });
}
export type Liquid = ReturnType<typeof liquid>;
/** Glass someone can hold: thick, a little of its own colour, and a sharp light on it. */
export const glass = (colour = '#ffffff', options: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.02, transmission: 1, thickness: 0.12, ior: 1.5, attenuationColor: new THREE.Color(colour), attenuationDistance: 0.14, specularIntensity: 1, envMapIntensity: 1.3, side: THREE.FrontSide, ...options });
