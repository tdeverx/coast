// Detective: every title is an island, and the people in it stand on the shore. Someone who is in two of them is a bridge.
import * as THREE from 'three';
import { Movie, dice, ease, mix, pop, type Hit, type Place, type Weather } from './stage';
import { Mist, Sparks, ball, box, coats, glow, group, hue, lamp, lighthouse, matt, person, picture, pine, put, rock, rod, tree, words } from './toys';

export type Isle = { id: string; name: string; art: string; at: [number, number]; who: string[]; seen: boolean };
type Built = Isle & { g: THREE.Group; board: THREE.MeshStandardMaterial; pegs: Map<string, THREE.Group>; ray: THREE.Group; lit: number; top: number; name: string; label: THREE.Sprite };
const span = 0.34;

export class Isles implements Place {
  readonly group = new THREE.Group(); readonly movie = new Movie(); readonly sparks = new Sparks(900);
  readonly weather: Weather = { top: 0x16264f, middle: 0x3f6396, low: 0xa9b7cf, sun: 0xffe6c4, from: [-0.55, 0.62, 0.35], strong: 2.7, above: 0xa9c4ff, below: 0x4a5270, fill: 1.35, deep: 0x123a5a, shallow: 0x2c7f88, haze: [34, 92], waves: 0.6, stars: 0.5, disc: 0 };
  readonly view = { at: [0, 0.6, 0.1] as [number, number, number], far: 24.5, down: 42, side: 0, near: 8, most: 29, roam: 9 };
  readonly shore: Place['shore']; readonly isles = new Map<string, Built>();
  onisle?: (id: string) => void; onperson?: (name: string, isle: string) => void; onpoint?: (id?: string) => void;
  private mist: Mist; private you = person(coats.you!, { hat: hue.wine }); private built: THREE.Object3D[] = []; private name = words('', { size: 14, plate: true }); private over?: string; private marks: THREE.Object3D[] = []; private here = '';

  constructor(all: Isle[]) {
    const puffs: ConstructorParameters<typeof Mist>[0] = [], r = dice(31);
    all.forEach((one, i) => {
      const g = new THREE.Group(), land = rock(1.32, 0.42, i * 7 + 3); g.position.set(one.at[0], 0, one.at[1]); g.add(land); const top = 0.42;
      const board = new THREE.MeshStandardMaterial({ map: picture(one.art), roughness: 0.55, emissive: 0xffffff, emissiveMap: picture(one.art), emissiveIntensity: 0.22 }), face = put(new THREE.PlaneGeometry(1.22, 1.83), board, [0, top + 1.3, -0.36]); g.add(box(1.36, 1.97, 0.08, matt(hue.cream), [0, top + 1.3, -0.42], undefined, 0.03), face, rod(0.045, 0.055, 0.7, matt(hue.bark), [-0.42, top + 0.2, -0.43]), rod(0.045, 0.055, 0.7, matt(hue.bark), [0.42, top + 0.2, -0.43]));
      const plant = i % 3 === 0 ? pine(0.75) : i % 3 === 1 ? tree(hue.blossom, 0.8) : tree(hue.leaf, 0.85); plant.position.set(i % 2 ? -0.86 : 0.86, top - 0.03, -0.3); g.add(plant); if (i % 4 === 0) { const l = lamp(); l.position.set(i % 2 ? 0.82 : -0.82, top - 0.03, -0.1); l.scale.setScalar(0.8); l.userData.light(1); g.add(l); }
      const pegs = new Map<string, THREE.Group>(); one.who.forEach((who, k) => { const p = person(colourOf(who), { hat: hash(who) % 3 === 0 ? [hue.wine, hue.teal, hue.ink][hash(who) % 7 % 3]! : 0, skin: [0xe9b796, 0xb97a56, 0x8a5a3f, 0xf2cfb0][hash(who) % 4]! }), u = (k + 0.5) / one.who.length * 2 - 1; p.position.set(u * 0.85, top - 0.03, 0.52 - u * u * 0.18); p.rotation.y = u * 0.3; p.scale.setScalar(0.98); p.userData.id = `who|${who}|${one.id}`; pegs.set(who, p); g.add(p); });
      const ray = group(put(new THREE.CylinderGeometry(1.1, 1.35, 6, 40, 1, true).translate(0, 3, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { much: { value: 0 }, tint: { value: new THREE.Color(hue.glow) } }, vertexShader: 'varying float h; void main(){ h=position.y/6.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float much; uniform vec3 tint; varying float h; void main(){ float a=much*.85*pow(1.-h,1.6); gl_FragColor=vec4(tint*a,a); }' }))); ray.traverse((part) => { part.raycast = () => {}; part.castShadow = false; }); g.add(ray);
      const label = words(one.name, { size: 11 }); label.position.set(0, -0.12, 1.5); g.add(label); g.traverse((part) => { if (part === g) part.userData.id = `isle|${one.id}`; }); this.group.add(g); this.isles.set(one.id, { ...one, g, board, pegs, ray, lit: 0, top, label });
      if (!one.seen) for (let k = 0; k < 20; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 1.15; puffs.push({ x: one.at[0] + Math.cos(a) * d, y: 0.35 + r() * 1.7, z: one.at[1] + 0.35 + Math.sin(a) * d * 0.7, size: 1.15 + r() * 0.5, of: one.id }); }
    });
    this.shore = { size: 34, draw: (pen) => { for (const { at: [x, z] } of all) { pen.beginPath(); pen.arc(x, z, 1.3, 0, 7); pen.fill(); } pen.beginPath(); pen.arc(0, -10.5, 1.8, 0, 7); pen.fill(); } };
    const tower = lighthouse(), foot = rock(1.8, 0.9, 77); foot.position.set(0, -0.1, -10.5); tower.position.set(0, 0.75, -10.5); tower.name = 'tower'; this.mist = new Mist(puffs, { light: 0xf4f6fb, dark: 0x8298bf }); this.name.visible = false; this.you.scale.setScalar(1.3); const me = words('You', { size: 11 }); me.position.y = 0.78; this.you.add(me); this.you.traverse((part) => (part.raycast = () => {})); this.group.add(foot, tower, this.mist.mesh, this.sparks.points, this.you, this.name);
  }
  touch = () => [...this.isles.values()].map(({ g }) => g);
  /** Start over: stand on one, and want to be on the other. */
  begin(from: string, to: string) { for (const one of [...this.built, ...this.marks]) this.group.remove(one); this.built = []; this.marks = []; this.light([]); this.here = from; const a = this.isles.get(from)!; this.you.position.set(a.at[0], a.top - 0.03, a.at[1] + 0.95); this.you.rotation.y = 0; this.mark(to); }
  private mark(id: string) { const one = this.isles.get(id)!, flag = group(rod(0.03, 0.03, 1.5, matt(hue.cream), [0, 0.75, 0]), box(0.62, 0.38, 0.02, matt(hue.red, { rough: 0.6 }), [0.33, 1.28, 0], undefined, 0.006), ball(0.055, matt(hue.brass, { metal: 0.6, rough: 0.3 }), [0, 1.53, 0])), shine = glow(hue.glow, 2.4, 0.5); shine.position.y = 1.2; flag.add(shine); flag.position.set(one.at[0] + 0.82, one.top - 0.05, one.at[1] - 0.4); this.marks.push(flag); this.group.add(flag); }
  /** These islands light up: someone is in them. */
  light(ids: string[], who?: string) { for (const one of this.isles.values()) { one.lit = ids.includes(one.id) ? 1 : 0; for (const [name, peg] of one.pegs) peg.userData.up = name === who && (ids.includes(one.id) || one.id === this.here) ? 1 : 0; } }
  /** You have watched it, so its fog goes. */
  clear(id: string, then?: () => void) { const one = this.isles.get(id)!; one.seen = true; this.movie.run(1.7, (t) => this.mist.blow(id, t), { done: then }); this.sparks.burst(new THREE.Vector3(one.at[0], 1.2, one.at[1]), { many: 40, colour: 0xffe2a8, fast: 1.6, up: 1, size: 0.12, over: 1.1, fall: 1 }); }
  /** A bridge from where you are, plank by plank, and you walk over. */
  bridge(to: string, who: string, then?: () => void) {
    const a = this.isles.get(this.here)!, b = this.isles.get(to)!, p = new THREE.Vector3(a.at[0], a.top, a.at[1]), q = new THREE.Vector3(b.at[0], b.top, b.at[1]), way = q.clone().sub(p).normalize(), from = p.clone().addScaledVector(way, 1.02), end = q.clone().addScaledVector(way, -1.02), far = from.distanceTo(end), n = Math.max(3, Math.round(far / span)), turn = Math.atan2(-way.z, way.x), all = new THREE.Group(); from.y = end.y = a.top - 0.1; this.group.add(all); this.built.push(all);
    const at = (t: number) => { const s = from.clone().lerp(end, t); s.y += Math.sin(t * Math.PI) * Math.min(0.75, far * 0.09); return s; }, across = new THREE.Vector3(-way.z, 0, way.x);
    for (let i = 0; i <= n; i++) { const t = i / n, spot = at(t), post = i % 3 === 0 || i === n, one = group(box(span * 0.86, 0.06, 0.74, matt(i % 2 ? hue.plank : 0xad744a), [0, 0, 0], undefined, 0.02)); if (post) for (const s of [-1, 1]) { one.add(rod(0.03, 0.035, 0.42, matt(hue.bark), [0, 0.2, s * 0.34]), ball(0.045, matt(hue.glow, { light: 2 }), [0, 0.44, s * 0.34])); const l = glow(hue.glow, 0.55, 0.5); l.position.set(0, 0.44, s * 0.34); one.add(l); } if (i % 6 === 3) one.add(rod(0.05, 0.05, spot.y + 0.5, matt(hue.bark), [0, -(spot.y + 0.5) / 2, 0])); one.position.copy(spot); one.rotation.y = turn; one.scale.setScalar(0.001); all.add(one); this.movie.run(0.5, (k) => { one.scale.setScalar(Math.max(0.001, pop(k))); one.position.y = spot.y + (1 - ease(k)) * 1.1; }, { wait: i * 0.05 }); }
    for (const s of [-1, 1]) { const rope = put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => at(i / 11).addScaledVector(across, s * 0.34).add(new THREE.Vector3(0, 0.34, 0)))), 40, 0.013, 5), matt(hue.cream)); rope.visible = false; all.add(rope); this.movie.run(0.1, () => {}, { wait: n * 0.05 + 0.4, done: () => (rope.visible = true) }); }
    all.traverse((part) => (part.raycast = () => {})); const said = words(who, { size: 11, plate: true }); said.position.copy(at(0.5)).add(new THREE.Vector3(0, 0.78, 0)); said.userData.much = 0; all.add(said); this.movie.run(0.5, (t) => (said.userData.much = Math.max(0.01, pop(t))), { wait: n * 0.05 + 0.3 });
    const start = this.you.position.clone(), last = new THREE.Vector3(b.at[0], b.top - 0.03, b.at[1] + 0.95); this.here = to; this.light([]);
    this.movie.run(1 + far * 0.16, (t) => { const e = ease(t), near = e < 0.14 ? start.clone().lerp(at(0), e / 0.14) : e > 0.86 ? at(1).lerp(last, (e - 0.86) / 0.14) : at((e - 0.14) / 0.72), step = near.clone().sub(this.you.position); if (step.lengthSq() > 1e-6) this.you.rotation.y = Math.atan2(step.x, step.z); near.y += Math.abs(Math.sin(t * far * 5)) * 0.09; this.you.position.copy(near); if (t === 1) this.you.rotation.y = 0; }, { wait: n * 0.05 + 0.2, done: then });
  }
  cheer(id: string) { const one = this.isles.get(id)!; for (let i = 0; i < 8; i++) this.movie.run(0.1, () => {}, { wait: i * 0.3, done: () => this.sparks.burst(new THREE.Vector3(one.at[0] + (Math.random() - 0.5) * 5, 3.6 + Math.random() * 2, one.at[1] - 1), { many: 90, colour: [hue.glow, hue.rose, hue.sky, 0x8fe8c0][i % 4]!, fast: 3.4, up: 0.5, size: 0.15, over: 1.3, fall: 2 }) }); }
  get at() { return this.here; }
  point(hit?: Hit) { const [kind, a, b] = hit?.id.split('|') ?? []; this.over = kind === 'who' ? `${a}|${b}` : undefined; const isle = kind === 'who' ? this.isles.get(b!) : undefined, peg = isle?.pegs.get(a!); this.name.visible = !!peg && !!isle?.seen; if (peg && isle?.seen) { this.name.userData.say(a); this.name.position.copy(peg.position).add(isle.g.position).add(new THREE.Vector3(0, 0.95, 0)); } this.onpoint?.(kind === 'isle' ? a : b); }
  press(hit?: Hit) { const [kind, a, b] = hit?.id.split('|') ?? []; if (kind === 'who') this.onperson?.(a!, b!); else if (kind === 'isle') this.onisle?.(a!); }
  tick(seconds: number, clock: number) {
    this.movie.tick(seconds); this.mist.tick(seconds, clock); this.sparks.tick(seconds); const beam = this.group.getObjectByName('beam'); if (beam) beam.rotation.y = clock * 0.35;
    for (const one of this.isles.values()) { const u = ((one.ray.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.much!; u.value = mix(u.value, one.lit * (0.8 + 0.2 * Math.sin(clock * 3)), Math.min(1, seconds * 6)); one.ray.visible = u.value > 0.01; for (const [name, peg] of one.pegs) { const up = peg.userData.up || (this.over === `${name}|${one.id}` ? 0.5 : 0); peg.position.y = mix(peg.position.y, one.top - 0.03 + up * (0.12 + 0.12 * Math.abs(Math.sin(clock * 5))), Math.min(1, seconds * 14)); } }
    for (const mark of this.marks) mark.rotation.y = Math.sin(clock * 1.4) * 0.22;
  }
}
const hash = (text: string) => [...text].reduce((sum, one) => (sum * 31 + one.charCodeAt(0)) >>> 0, 7);
/** Someone has the same coat on every island. */
export const colourOf = (who: string) => [hue.red, hue.teal, hue.plum, hue.sky, hue.clay, hue.sage, hue.wine, hue.violet, hue.blossom, hue.leaf, hue.gold, hue.stone][hash(who) % 12]!;
