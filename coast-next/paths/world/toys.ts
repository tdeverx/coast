// What the coast is made of. One set of materials and shapes for all four games, so a boat is the same boat everywhere.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { dice } from './stage';

/** Every colour of the world, once. */
export const hue = {
  sand: 0xe6c79c, clay: 0xcf7d5c, moss: 0x7f9d6b, pine: 0x2f5f52, sage: 0xa9b98a, rose: 0xd98f8f, stone: 0x6f7286, slate: 0x39465f, night: 0x1c2740, wood: 0x9a6547, bark: 0x5c3b30, plank: 0xb98158,
  cream: 0xf6ead4, white: 0xf4f3ee, red: 0xc8463f, wine: 0x7c2338, teal: 0x2f8f8d, sky: 0x7db6d6, gold: 0xf2b84b, glow: 0xffc873, blossom: 0xf4a8b8, plum: 0x5a2f5c, ink: 0x161a2b, brass: 0xc99a4a, leaf: 0x5b8a4e, violet: 0x424ef0,
} as const;
export type Hue = keyof typeof hue;
/** Whose is whose, everywhere. */
export const coats: Record<string, number> = { you: hue.gold, Mira: hue.rose, Joss: hue.sky, Devi: 0x8fc79a };

const made = new Map<string, THREE.MeshStandardMaterial>();
export function matt(colour: number, { rough = 0.78, metal = 0, light = 0 }: { rough?: number; metal?: number; light?: number } = {}) {
  const key = [colour, rough, metal, light].join(); let one = made.get(key);
  if (!one) made.set(key, one = new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal, emissive: light ? colour : 0, emissiveIntensity: light }));
  return one;
}
const shapes = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry) => { let one = shapes.get(key); if (!one) shapes.set(key, one = make()); return one; };
export function put(shape: THREE.BufferGeometry, stuff: THREE.Material | THREE.Material[], at: [number, number, number] = [0, 0, 0], turn: [number, number, number] = [0, 0, 0]) {
  const mesh = new THREE.Mesh(shape, stuff); mesh.position.set(...at); mesh.rotation.set(...turn); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}
type At = [number, number, number];
export const box = (x: number, y: number, z: number, stuff: THREE.Material | THREE.Material[], at?: At, turn?: At, round = Math.min(x, y, z) * 0.22) => put(once(`b${x},${y},${z},${round}`, () => new RoundedBoxGeometry(x, y, z, 3, round)), stuff, at, turn);
export const rod = (top: number, foot: number, high: number, stuff: THREE.Material, at?: At, turn?: At, sides = 20) => put(once(`r${top},${foot},${high},${sides}`, () => new THREE.CylinderGeometry(top, foot, high, sides)), stuff, at, turn);
export const ball = (size: number, stuff: THREE.Material, at?: At) => put(once(`s${size}`, () => new THREE.SphereGeometry(size, 24, 18)), stuff, at);
export const cone = (size: number, high: number, stuff: THREE.Material, at?: At, sides = 18) => put(once(`c${size},${high},${sides}`, () => new THREE.ConeGeometry(size, high, sides)), stuff, at);
export const group = (...parts: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...parts); return g; };
const spun = (key: string, points: [number, number][], sides = 28) => once(key, () => new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(24), sides));

/** A soft round light, in place of a glow that would cost a second picture of everything. */
let halo: THREE.Texture | undefined;
export function glow(colour: number, size: number, strong = 0.8) {
  if (!halo) { const c = document.createElement('canvas'); c.width = c.height = 128; const p = c.getContext('2d')!, g = p.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); p.fillStyle = g; p.fillRect(0, 0, 128, 128); halo = new THREE.CanvasTexture(c); }
  const one = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: colour, transparent: true, opacity: strong, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); one.scale.setScalar(size); one.raycast = () => {}; return one;
}

/** Someone. A peg in a coat, with a face. */
export function person(coat: number, { hat = 0, skin = 0xe9b796 }: { hat?: number; skin?: number } = {}) {
  const dark = matt(hue.ink, { rough: 0.4 }), g = group(
    put(spun('coat', [[0.001, 0], [0.15, 0.005], [0.165, 0.04], [0.15, 0.16], [0.115, 0.3], [0.075, 0.37], [0.001, 0.385]]), matt(coat)),
    ball(0.115, matt(skin), [0, 0.47, 0]),
    put(once('hair', () => new THREE.SphereGeometry(0.122, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.46)), matt(hat || hue.bark), [0, 0.483, -0.008], [-0.32, 0, 0]),
    ball(0.014, dark, [-0.04, 0.475, 0.108]), ball(0.014, dark, [0.04, 0.475, 0.108]),
    put(once('scarf', () => new THREE.TorusGeometry(0.075, 0.026, 10, 22)), matt(hue.cream), [0, 0.37, 0], [Math.PI / 2, 0, 0]),
  );
  if (hat) g.add(rod(0.17, 0.17, 0.018, matt(hat), [0, 0.5, 0], [-0.1, 0, 0]));
  return g;
}

/** A hull out of one formula: narrow at both ends, higher at the bow. */
function hull(long: number, wide: number, deep: number) {
  const n = 28, m = 12, points: number[] = [], faces: number[] = [];
  for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) { const u = i / n * 2 - 1, v = k / m * Math.PI, w = wide * Math.pow(1 - Math.pow(Math.abs(u), u > 0 ? 2.1 : 4), 0.62), rise = 0.16 * long * Math.pow(Math.max(0, u), 2.4) + 0.05 * long * u * u; points.push(u * long, rise - deep * (1 - Math.pow(Math.abs(u), 3) * 0.75) * Math.pow(Math.sin(v), 0.7), w * Math.cos(v)); }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, b = a + m + 1; faces.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); g.setIndex(faces); g.computeVertexNormals(); return g;
}
const side = new Map<number, THREE.MeshStandardMaterial>();
/** A small boat with someone in it. `cannon` turns towards what it shoots at. It looks along +x. */
export function boat(coat: number, who = true) {
  let paint = side.get(coat); if (!paint) side.set(coat, paint = new THREE.MeshStandardMaterial({ color: coat, roughness: 0.55, side: THREE.DoubleSide }));
  const rim = once('rim', () => { const curve = (s: number) => new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => { const u = i / 14 * 2 - 1; return new THREE.Vector3(u, 0.16 * Math.pow(Math.max(0, u), 2.4) + 0.05 * u * u, s * 0.36 * Math.pow(1 - Math.pow(Math.abs(u), u > 0 ? 2.1 : 4), 0.62)); })); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...curve(1).points, ...curve(-1).points.reverse().slice(1)]), 70, 0.028, 8); });
  const g = group(put(once('hull', () => hull(1, 0.36, 0.34)), paint), put(rim, matt(hue.cream)), box(1.34, 0.03, 0.5, matt(hue.plank), [-0.08, -0.06, 0]), box(0.4, 0.3, 0.38, matt(hue.cream), [-0.42, 0.13, 0]), box(0.48, 0.05, 0.46, paint, [-0.42, 0.3, 0]), box(0.02, 0.13, 0.22, matt(hue.glow, { light: 1.6 }), [-0.21, 0.17, 0]), rod(0.018, 0.024, 0.85, matt(hue.bark), [-0.42, 0.7, 0]));
  const lamp = ball(0.05, matt(hue.glow, { light: 2.4 }), [-0.42, 1.14, 0]); g.add(lamp); const shine = glow(hue.glow, 0.9, 0.55); shine.position.copy(lamp.position); g.add(shine);
  const flag = put(once('flag', () => { const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-0.36, 0.1), new THREE.Vector2(0, 0.22)]); return new THREE.ShapeGeometry(s); }), paint, [-0.44, 0.86, 0]); g.add(flag);
  const cannon = group(put(spun('cannon', [[0.001, -0.02], [0.075, 0], [0.085, 0.06], [0.06, 0.26], [0.066, 0.31], [0.045, 0.32]], 18), matt(hue.ink, { rough: 0.35, metal: 0.5 }), [0, 0, 0], [0, 0, -1.05])); cannon.position.set(0.42, 0.06, 0); cannon.name = 'cannon'; cannon.visible = false; g.add(cannon);
  if (who) { const p = person(coat); p.position.set(0.06, -0.03, 0); p.rotation.y = Math.PI / 2; p.scale.setScalar(0.95); g.add(p); }
  return g;
}

/** The one thing every picture of Coast has. `beam` turns. */
export function lighthouse() {
  const stripe = (from: number, to: number, stuff: THREE.Material) => rod(0.42 - to * 0.05, 0.42 - from * 0.05, to - from, stuff, [0, (from + to) / 2, 0], undefined, 32);
  const g = group(...[0, 1, 2, 3, 4].map((i) => stripe(i * 0.62, (i + 1) * 0.62, matt(i % 2 ? hue.red : hue.white, { rough: 0.6 }))), rod(0.44, 0.38, 0.1, matt(hue.ink), [0, 3.14, 0]), rod(0.2, 0.2, 0.4, matt(hue.glow, { light: 3 }), [0, 3.38, 0]), cone(0.36, 0.34, matt(hue.red, { rough: 0.6 }), [0, 3.75, 0], 32), ball(0.05, matt(hue.brass, { metal: 0.7, rough: 0.3 }), [0, 3.95, 0]), box(0.24, 0.42, 0.08, matt(hue.bark), [0, 0.2, 0.4]));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(rod(0.012, 0.012, 0.44, matt(hue.ink), [Math.cos(a) * 0.29, 3.38, Math.sin(a) * 0.29], undefined, 6)); }
  const shine = glow(hue.glow, 3.4, 0.75); shine.position.y = 3.38; g.add(shine);
  const ray = new THREE.Mesh(new THREE.ConeGeometry(1.5, 17, 40, 1, true).translate(0, -8.5, 0).rotateZ(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color(hue.glow) } }, vertexShader: 'varying float far; varying vec3 n; varying vec3 e; void main(){ far=abs(position.x)/17.; vec4 v=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-v.xyz); gl_Position=projectionMatrix*v; }', fragmentShader: 'uniform vec3 tint; varying float far; varying vec3 n; varying vec3 e; void main(){ float a=pow(abs(dot(normalize(n),normalize(e))),2.2)*pow(1.-far,1.7)*.42; gl_FragColor=vec4(tint*a,a); }' }));
  ray.raycast = () => {}; ray.renderOrder = 5; const beam = group(ray); beam.position.y = 3.38; beam.name = 'beam'; g.add(beam);
  return g;
}

/** A rock that stands in the water, never the same twice. Its top is flat enough to stand on. */
export function rock(size: number, high: number, seed: number, { grass = true, colour = hue.stone as number }: { grass?: boolean; colour?: number } = {}) {
  const r = dice(seed), a = Array.from({ length: 5 }, () => r() * 6.28), geo = new THREE.SphereGeometry(1, 56, 30), p = geo.attributes.position!, paint: number[] = [], base = new THREE.Color(colour), top = new THREE.Color(hue.moss), wet = new THREE.Color(hue.sand), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), way = Math.atan2(z, x), wave = 1 + 0.1 * Math.sin(2 * way + a[0]!) + 0.075 * Math.sin(3 * way + a[1]!) + 0.045 * Math.sin(5 * way + a[2]!) + 0.03 * Math.sin(9 * way + a[3]! + y * 7);
    const flat = Math.min(y, 0.62 + 0.03 * Math.sin(x * 7 + a[4]!) * Math.sin(z * 6)), wide = Math.pow(Math.hypot(x, z), 0.72);
    const n = Math.hypot(x, z) || 1; p.setXYZ(i, x / n * wide * size * wave, flat / 0.62 * high, z / n * wide * size * wave);
    c.copy(base).multiplyScalar(0.82 + 0.3 * r()); if (y > -0.02 && y < 0.14) c.lerp(wet, 0.75); if (grass && y > 0.5) c.copy(top).multiplyScalar(0.94 + 0.12 * r()); paint.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3)); geo.computeVertexNormals();
  return put(geo, rocky);
}
const rocky = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });

export function pine(high = 1) { const g = group(rod(0.05, 0.07, 0.3, matt(hue.bark), [0, 0.15, 0], undefined, 8), ...[0, 1, 2].map((i) => cone(0.34 - i * 0.08, 0.46, matt(i === 2 ? hue.leaf : hue.pine), [0, 0.45 + i * 0.25, 0], 9))); g.scale.setScalar(high); return g; }
export function tree(colour: number, high = 1) { const g = group(rod(0.04, 0.07, 0.5, matt(hue.bark), [0, 0.25, 0], [0, 0, 0.08], 8), ball(0.27, matt(colour), [0, 0.66, 0]), ball(0.2, matt(colour), [0.2, 0.56, 0.06]), ball(0.18, matt(colour), [-0.17, 0.55, -0.04]), ball(0.16, matt(colour), [0.03, 0.6, 0.2])); g.scale.setScalar(high); return g; }
/** A lamp on a post, off until it is lit. */
export function lamp() {
  const shine = glow(hue.glow, 1.5, 0.75), bulb = put(once('bulb', () => new THREE.SphereGeometry(0.135, 20, 14)), new THREE.MeshStandardMaterial({ color: 0x53617c, roughness: 0.4 }), [0, 0.86, 0]); shine.position.y = 0.86; shine.visible = false;
  const g = group(rod(0.09, 0.12, 0.08, matt(hue.ink), [0, 0.04, 0]), rod(0.025, 0.035, 0.74, matt(hue.ink), [0, 0.42, 0]), bulb, rod(0.05, 0.07, 0.05, matt(hue.ink), [0, 0.75, 0]), shine);
  g.userData.light = (much: number) => { const m = bulb.material as THREE.MeshStandardMaterial; m.emissive.set(hue.glow); m.emissiveIntensity = much * 2.6; shine.visible = much > 0.02; (shine.material as THREE.SpriteMaterial).opacity = 0.75 * much; };
  return g;
}

/** Words in the world: the same type as the interface, always the same size on the screen. */
export function words(text: string, { size = 14, quiet = false, plate = false }: { size?: number; quiet?: boolean; plate?: boolean } = {}) {
  const k = 3, canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!, font = `${size > 14 ? 800 : 650} ${size * k}px Inter, system-ui, sans-serif`, pad = plate ? 12 : 8;
  const one = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false, toneMapped: false })); one.renderOrder = 30; one.raycast = () => {};
  const say = (next: string) => {
    pen.font = font; const wide = pen.measureText(next).width / k + 2 * pad, high = size * 1.4 + (plate ? 12 : 10); canvas.width = Math.ceil(wide * k); canvas.height = Math.ceil(high * k); pen.font = font; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    if (plate) { pen.fillStyle = 'rgba(0,0,0,.6)'; pen.beginPath(); pen.roundRect(0, 0, canvas.width, canvas.height, canvas.height / 2); pen.fill(); } else { pen.shadowColor = 'rgba(8,12,28,.9)'; pen.shadowBlur = 5 * k; }
    pen.fillStyle = quiet ? 'rgba(241,243,247,.7)' : '#f1f3f7'; const y = canvas.height / 2 + size * k * 0.04; pen.fillText(next, canvas.width / 2, y); if (!plate) pen.fillText(next, canvas.width / 2, y);
    const m = one.material; m.map?.dispose(); m.map = new THREE.CanvasTexture(canvas); m.map.colorSpace = THREE.SRGBColorSpace; m.map.generateMipmaps = false; m.map.minFilter = THREE.LinearFilter; m.needsUpdate = true; one.userData.px = [wide, high];
  };
  say(text); one.userData.say = say;
  // One px of the screen, at one step from the camera.
  one.onBeforeRender = (renderer, _scene, camera) => { const px = 2 * Math.tan((camera as THREE.PerspectiveCamera).fov * Math.PI / 360) / renderer.domElement.clientHeight, [x, y] = one.userData.px as [number, number], s = ((one.userData.much ?? 1) as number) * Math.min(1, renderer.domElement.clientWidth * 0.94 / x, Math.max(0.8, renderer.domElement.clientWidth / 520)); one.scale.set(x * px * s, y * px * s, 1); one.updateMatrixWorld(); };
  one.scale.setScalar(0.05);
  return one;
}

const pictures = new Map<string, THREE.Texture>();
/** A picture as a texture, once. */
export function picture(src: string) { let one = pictures.get(src); if (!one) { one = new THREE.TextureLoader().load(src); one.colorSpace = THREE.SRGBColorSpace; one.anisotropy = 8; pictures.set(src, one); } return one; }

/** Sparks, leaves, smoke: many small things that fly for a moment. */
export class Sparks {
  readonly points: THREE.Points; private at = 0; private speed: Float32Array; private life: Float32Array; private pull: Float32Array;
  constructor(private many = 500, light = true) {
    const g = new THREE.BufferGeometry(); for (const [name, n] of [['position', 3], ['tint', 3], ['size', 1], ['much', 1]] as const) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(many * n), n));
    this.speed = new Float32Array(many * 3); this.life = new Float32Array(many * 2); this.pull = new Float32Array(many);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: light ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { high: { value: 900 } }, vertexShader: 'attribute vec3 tint; attribute float size,much; varying vec4 c; uniform float high; void main(){ c=vec4(tint,much); vec4 v=modelViewMatrix*vec4(position,1.); gl_PointSize=size*high/-v.z; gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.15,d)*c.a; if(a<.01) discard; gl_FragColor=vec4(c.rgb,a); }' }));
    this.points.frustumCulled = false; this.points.raycast = () => {}; this.points.renderOrder = 8; this.points.onBeforeRender = (r) => { (this.points.material as THREE.ShaderMaterial).uniforms.high!.value = r.domElement.height * 1.7; };
  }
  burst(where: THREE.Vector3, { many = 40, colour = hue.glow as number, fast = 3, up = 1.5, size = 0.12, over = 1, fall = 4, wide = 0 }: { many?: number; colour?: number; fast?: number; up?: number; size?: number; over?: number; fall?: number; wide?: number } = {}) {
    const g = this.points.geometry, c = new THREE.Color(colour); if (calm()) many = Math.min(many, 6);
    for (let k = 0; k < many; k++) { const i = this.at = (this.at + 1) % this.many, a = Math.random() * 6.283, y = Math.random() * 2 - 1, r = Math.sqrt(1 - y * y), f = fast * (0.35 + 0.65 * Math.random());
      g.attributes.position!.setXYZ(i, where.x + (Math.random() - 0.5) * wide, where.y + (Math.random() - 0.5) * wide * 0.4, where.z + (Math.random() - 0.5) * wide); this.speed.set([Math.cos(a) * r * f, y * f * 0.6 + up, Math.sin(a) * r * f], i * 3);
      g.attributes.tint!.setXYZ(i, c.r, c.g, c.b); g.attributes.size!.setX(i, size * (0.5 + Math.random())); const l = over * (0.5 + 0.7 * Math.random()); this.life[i * 2] = l; this.life[i * 2 + 1] = l; this.pull[i] = fall; }
  }
  tick(seconds: number) {
    const g = this.points.geometry, p = g.attributes.position!, m = g.attributes.much!;
    for (let i = 0; i < this.many; i++) { const l = this.life[i * 2]!; if (l <= 0) { if (m.getX(i)) m.setX(i, 0); continue; } this.life[i * 2] = l - seconds; this.speed[i * 3 + 1]! -= this.pull[i]! * seconds; p.setXYZ(i, p.getX(i) + this.speed[i * 3]! * seconds, p.getY(i) + this.speed[i * 3 + 1]! * seconds, p.getZ(i) + this.speed[i * 3 + 2]! * seconds); m.setX(i, Math.max(0, Math.min(1, l / this.life[i * 2 + 1]! * 1.6))); }
    for (const name of ['position', 'tint', 'size', 'much']) g.attributes[name]!.needsUpdate = true;
  }
}
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fog as many soft puffs, lit from above. Each belongs to something, and blows away with it. */
export class Mist {
  readonly mesh: THREE.InstancedMesh; private much: THREE.InstancedBufferAttribute; private base: { x: number; y: number; z: number; size: number; of: string; beat: number }[]; private gone = new Map<string, number>(); private spot = new THREE.Object3D();
  constructor(puffs: { x: number; y: number; z: number; size: number; of: string }[], { light = 0xffffff, dark = 0x8fa3c4 }: { light?: number; dark?: number } = {}) {
    const r = dice(5); this.base = puffs.map((one) => ({ ...one, beat: r() * 6.28 }));
    const g = new THREE.PlaneGeometry(1, 1); this.much = new THREE.InstancedBufferAttribute(new Float32Array(puffs.length).fill(1), 1); g.setAttribute('much', this.much); g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(puffs.map(() => r())), 1));
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { light: { value: new THREE.Color(light) }, dark: { value: new THREE.Color(dark) }, clock: { value: 0 } },
      vertexShader: 'attribute float much,seed; varying vec2 q; varying float a,s; void main(){ q=uv-.5; a=much; s=seed; vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float k=length(instanceMatrix[0].xyz); c.xy+=position.xy*k*vec2(1.25,.95); vec4 e=c; e.z+=.9; vec4 g=projectionMatrix*e; gl_Position=projectionMatrix*c; gl_Position.z=g.z/g.w*gl_Position.w; }',
      fragmentShader: `uniform vec3 light,dark; uniform float clock; varying vec2 q; varying float a,s;
        float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        void main(){ vec2 p=q*4.+s*40.; float n=noise(p+clock*.06)*.6+noise(p*2.3-clock*.05)*.4; float d=length(q)*2.; float m=smoothstep(1.,.15,d+(n-.5)*.75)*a; if(m<.01) discard; vec3 c=mix(dark,light,smoothstep(-.42,.4,q.y+(n-.5)*.6)); gl_FragColor=vec4(c,m*.72);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` }), puffs.length);
    this.mesh.raycast = () => {}; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.tick(0, 0);
  }
  /** From 0, all there, to 1, blown away. */
  blow(of: string, t: number) { this.gone.set(of, t); }
  tick(_: number, clock: number) {
    (this.mesh.material as THREE.ShaderMaterial).uniforms.clock!.value = clock;
    this.base.forEach(({ x, y, z, size, of, beat }, i) => { const t = this.gone.get(of) ?? 0, away = t * t * 2.6, a = beat; this.spot.position.set(x + Math.sin(clock * 0.24 + beat) * 0.07 + Math.cos(a) * away, y + Math.sin(clock * 0.4 + beat) * 0.03 + t * 0.9, z + Math.sin(a) * away); this.spot.scale.setScalar(t >= 1 ? 0.0001 : size * (1 + t * 0.9)); this.spot.updateMatrix(); this.mesh.setMatrixAt(i, this.spot.matrix); this.much.setX(i, 1 - t); });
    this.mesh.instanceMatrix.needsUpdate = this.much.needsUpdate = true;
  }
}
