/** The one long table with every place on it. It draws, moves and lights things, and knows nothing of what it means: `craft.svelte.ts` tells it what happened. */
import * as THREE from 'three';
import type { Effect, Ingredient, Taste } from '../ingredients';
import { chance, juiceOf, type CakeKind, type Drop, type Made } from '../rules';
import { bottle, jar, letters, pint } from './bottle';
import { cake, plate, stand, type Cake } from './cake';
import { fruit } from './fruit';
import { cup, flask, still } from './later';
import { canvasOf, mix, textureOf } from './make';
import { lamps, Table, wall } from './room';

export type Place = 'tonight' | 'bakery' | 'brewery' | 'coffee' | 'distillery' | 'alchemist' | 'party' | 'shelf';
type Spot = { x: number; eye: [number, number, number]; to: [number, number, number]; fov: number; key: number; room: number; glow: string; second: string };
const spots: Record<Place, Spot> = {
  tonight: { x: 0, eye: [0, 3.5, 5.9], to: [0, 0.1, 0.1], fov: 27, key: 190, room: 0.55, glow: '#7a4a24', second: '#33406e' },
  bakery: { x: 7, eye: [0, 2.25, 6.6], to: [0, 0.42, 0.2], fov: 25, key: 190, room: 0.55, glow: '#8a5a34', second: '#7a2f48' },
  brewery: { x: 14, eye: [0, 1.5, 6.4], to: [0, 0.76, 0], fov: 25, key: 170, room: 0.6, glow: '#7a5420', second: '#2f4a3a' },
  coffee: { x: 21, eye: [0, 1.9, 4.6], to: [0, 0.35, 0], fov: 24, key: 34, room: 0.16, glow: '#40240f', second: '#1a1420' },
  distillery: { x: 28, eye: [0, 1.5, 5.6], to: [0, 0.8, 0], fov: 25, key: 34, room: 0.2, glow: '#402010', second: '#1a1420' },
  alchemist: { x: 35, eye: [0, 1.4, 5.2], to: [0.15, 0.62, 0], fov: 25, key: 30, room: 0.16, glow: '#2c1a52', second: '#0f2c2a' },
  party: { x: 44, eye: [0, 1.9, 8.3], to: [0, 1.05, 0], fov: 29, key: 150, room: 0.45, glow: '#3a3048', second: '#2a3050' },
  shelf: { x: 56, eye: [0, 1.7, 6.3], to: [0, 0.6, 0], fov: 25, key: 190, room: 0.55, glow: '#6a4a3a', second: '#33406e' },
};
const white = new THREE.Color('#fff');
const ease = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, out = (t: number) => 1 - (1 - t) ** 3, back = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, clamp = (t: number) => Math.max(0, Math.min(1, t));
type Body = { mesh: THREE.Object3D; v: THREE.Vector3; spin: THREE.Vector3; r: number; rests: boolean; floor: number; dies?: number };
export type Guest = { id: string; name: string; face: string };

export class World {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(27, 1, 0.1, 60); private table = new Table(); private back = wall();
  private key = new THREE.SpotLight('#fff1e0', 190, 0, 0.62, 0.8); private rim = new THREE.PointLight('#ffffff', 0, 9, 1.6);
  private at: Spot = { ...spots.tonight }; private goal: Spot = spots.tonight; place: Place = 'tonight'; private glowTo = new THREE.Color(); private secondTo = new THREE.Color(); private dim = 1; private dimTo = 1;
  private moves = new Set<(dt: number) => boolean>(); private bodies: Body[] = []; private time = 0; private runs = false; private last = 0; private aside = 0; private point = new THREE.Vector2(); private lean = new THREE.Vector2(); private idle = 9; private size = { w: 1, h: 1 };
  /** Said when nothing moves any more, and now and then while something does, so glass over it can look again. */
  onrest: () => void = () => {}; private told = 0;
  /** For someone who asked for less motion: everything is simply there. */
  still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private parts = new Map<string, THREE.Object3D>();
  private bakes = new THREE.Group(); private china = stand(); private bowls: THREE.Group[] = []; private cake?: Cake;
  private brews = new THREE.Group(); private jar = jar(); private jarLevel = 0; private busy = 0; private fresh?: { bottle: ReturnType<typeof bottle>; pint: ReturnType<typeof pint> };
  private laid = new THREE.Group(); private nights = new THREE.Group(); private screen: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private spill = new THREE.PointLight('#ffffff', 0, 9, 1.3); private spillTo = 0; private guests: { group: THREE.Group; face: THREE.Sprite; x: number; z: number; pint?: ReturnType<typeof pint> }[] = []; private brought?: { made: Made; cake?: Cake; bottle?: ReturnType<typeof bottle>; all: THREE.Group };
  private flying: THREE.InstancedMesh; private effect?: { kind: Effect; twist: Taste; much: number; since: number; made: Made; ends?: number }; private pulse = 0; private find = new THREE.SpotLight('#fff3c8', 0, 0, 0.16, 0.5); private cards: THREE.Group[] = []; private won = -1; private flakes = 0; private second?: Effect;
  private shelved = new Map<string, THREE.Group>(); private shown = 0;

  constructor(private element: HTMLElement) {
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })); this.canvas = renderer.domElement;
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.transmissionResolutionScale = 0.75;
    const { scene, key } = this; scene.environment = lamps(renderer); scene.environmentIntensity = 0.55;
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.normalBias = 0.02; key.shadow.bias = -0.0012; key.shadow.camera.near = 2; key.shadow.camera.far = 14;
    scene.add(this.back, this.table, key, key.target, this.rim, this.find, this.find.target, this.spill);
    // The bakery: the stand and three small bowls for what goes in.
    this.bakes.position.x = spots.bakery.x; this.china.position.z = -0.05; this.bakes.add(this.china); scene.add(this.bakes);
    for (let i = 0; i < 3; i++) { const bowl = new THREE.Group(), dish = plate(); dish.scale.setScalar(0.62); bowl.add(dish); bowl.position.set((i - 1) * 0.74, 0, 1.12 + (i === 1 ? 0.12 : 0)); this.bowls.push(bowl); this.bakes.add(bowl); }
    this.brews.position.x = spots.brewery.x; this.brews.add(this.jar.all); this.jar.fill(0.8, 0); this.jarLevel = 0.8; this.jar.drink.paint('#a9c4cc'); scene.add(this.brews);
    for (const [name, thing] of [['coffee', cup()], ['distillery', still()], ['alchemist', flask()]] as const) { thing.position.x = spots[name].x - (name === 'alchemist' ? 0.2 : 0); scene.add(thing); }
    // The party: a screen on the wall, and what it lights.
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 4.1 * 9 / 16), new THREE.ShaderMaterial({ transparent: true, uniforms: { map: { value: null }, was: { value: null }, turned: { value: 1 }, on: { value: 0 }, warm: { value: 0 }, cold: { value: 0 }, time: { value: 0 } }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 at; uniform sampler2D map; uniform float on; uniform float warm; uniform float cold; uniform float time;
        void main() { vec2 p = abs(at - 0.5) * vec2(16.0, 9.0) - vec2(8.0, 4.5) + 0.42; float d = length(max(p, 0.0)) - 0.42; float a = 1.0 - smoothstep(-0.02, 0.02, d);
          vec2 uv = (at - 0.5) * (0.94 - 0.03 * sin(time * 0.07)) + 0.5 + vec2(sin(time * 0.05), cos(time * 0.06)) * 0.012; vec3 c = texture2D(map, uv).rgb; c = mix(c, c * vec3(1.25, 0.92, 0.62), warm); c = mix(c, c * vec3(0.72, 0.95, 1.2), cold); gl_FragColor = vec4(mix(c * 0.07 + 0.004, c * 1.05, on), a);
          #include <colorspace_fragment>
        }` })); this.screen.position.set(0, 1.72, -1.7); this.screen.renderOrder = 1;
    this.nights.position.x = spots.party.x; this.nights.add(this.screen, this.laid); this.spill.position.set(spots.party.x, 1.5, -0.7); scene.add(this.nights);
    this.flying = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.95 }), 420); this.flying.frustumCulled = false; this.flying.visible = false; this.flying.position.x = spots.party.x; scene.add(this.flying);
    scene.add(this.shelfOf);
    element.append(this.canvas); this.canvas.style.cssText = 'display:block;width:100%;height:100%';
    this.fit();
    const moved = (event: PointerEvent) => { this.point.set(event.clientX / innerWidth * 2 - 1, event.clientY / innerHeight * 2 - 1); this.wake(); }; addEventListener('pointermove', moved); this.stops.push(() => removeEventListener('pointermove', moved));
    this.key.shadow.autoUpdate = true; this.look(); this.wake();
  }
  private shelfOf = new THREE.Group(); private stops: (() => void)[] = [];
  static async make(element: HTMLElement) { await letters().catch(() => []); return new World(element); }
  stop() { this.renderer.setAnimationLoop(null); this.stops.forEach((stop) => stop()); this.renderer.dispose(); this.canvas.remove(); }

  /** As large as what it stands in. Call it when that changes. */
  fit() { const w = Math.max(1, this.element.clientWidth), h = Math.max(1, this.element.clientHeight), much = Math.min(devicePixelRatio, 2) * Math.min(1, 2600 / (w * Math.min(devicePixelRatio, 2))); this.size = { w, h }; this.renderer.setPixelRatio(much); this.renderer.setSize(w, h, false); this.table.size(Math.round(w * 0.6), Math.round(h * 0.6)); this.look(); this.draw(); }
  /** How many px of the screen the side takes, so what this is about stands in the middle of the rest. */
  room(px: number) { this.aside = px; this.wake(); }

  /* Time. */
  private wake() { this.idle = 0; if (!this.runs) { this.runs = true; this.last = performance.now(); this.renderer.setAnimationLoop(this.step); } }
  private step = (now: number) => {
    const since = Math.max(0, now - this.last) / 1000; this.last = now;
    // A tab that was away, or a slow moment, never makes anything jump.
    const dt = Math.min(0.05, since || 0.016); this.time += dt; this.told += since;
    for (const move of this.moves) if (!move(dt)) this.moves.delete(move);
    const falls = this.fall(dt), glides = this.glide(dt), lives = this.live(dt);
    this.draw(); this.idle = this.moves.size || falls || glides || lives ? 0 : this.idle + 1;
    if (this.told > 0.22 || this.idle === 2) { this.told = 0; this.onrest(); }
    if (this.idle > 3) { this.runs = false; this.renderer.setAnimationLoop(null); }
  };
  /** Runs something from 0 to 1. Done when it is over. */
  private run(seconds: number, does: (t: number) => void, wait = 0): Promise<void> {
    if (this.still) { does(1); this.wake(); return Promise.resolve(); }
    return new Promise((done) => { let t = -wait; does(0); this.moves.add((dt) => { t += dt; if (t < 0) return true; const share = Math.min(1, t / seconds); does(share); if (share === 1) done(); return share < 1; }); this.wake(); });
  }
  wait = (seconds: number) => this.run(seconds, () => {});
  private glide(dt: number) {
    const k = this.still ? 1 : 1 - Math.exp(-dt * 3.2), a = this.at, g = this.goal; let far = 0;
    const to = (now: number, then: number) => { far = Math.max(far, Math.abs(then - now)); return now + (then - now) * k; };
    a.x = to(a.x, g.x + (g === spots.shelf ? this.shown * 1.9 : 0)); a.fov = to(a.fov, g.fov); a.eye = a.eye.map((one, i) => to(one, g.eye[i]!)) as Spot['eye']; a.to = a.to.map((one, i) => to(one, g.to[i]!)) as Spot['to']; a.key = to(a.key, g.key); a.room = to(a.room, g.room);
    this.dim += (this.dimTo - this.dim) * k; far = Math.max(far, Math.abs(this.dimTo - this.dim)); this.lean.lerp(this.point, this.still ? 0 : k); if (!this.still) far = Math.max(far, this.lean.distanceTo(this.point) * 0.1);
    this.back.uniforms.glow.value.lerp(this.glowTo, k); this.back.uniforms.second.value.lerp(this.secondTo, k); this.table.shines.glow.value.copy(this.back.uniforms.glow.value); this.look(); return far > 0.0015;
  }
  private look() {
    const { camera, at, size } = this, tall = Math.min(1.9, Math.max(1, 1.16 / ((size.w - this.aside) / size.h)));
    camera.fov = at.fov; camera.aspect = size.w / size.h; camera.position.set(at.x + at.eye[0] + this.lean.x * 0.22, at.eye[1] * (0.5 + tall / 2) - this.lean.y * 0.1, at.eye[2] * tall); camera.lookAt(at.x + at.to[0], at.to[1], at.to[2]); camera.setViewOffset(size.w, size.h, this.aside ? this.aside / 2 - Math.min(150, size.w * 0.09) : 0, size.h * (this.aside ? 0.035 : 0.1), size.w, size.h); camera.updateMatrixWorld();
    this.key.position.set(at.x - 2.5, 6, 3.5); this.key.target.position.set(at.x, 0.3, 0); this.key.intensity = at.key * this.dim; this.scene.environmentIntensity = at.room * (0.12 + 0.88 * this.dim); this.back.position.x = at.x; this.table.position.x = at.x;
    const later = this.goal === spots.coffee || this.goal === spots.distillery || this.goal === spots.alchemist; this.rim.position.set(at.x + 1.7, 1.9, -1.4); this.rim.intensity = later ? Math.max(0, 9 * (1 - Math.abs(at.x - this.goal.x) / 3)) : 0; this.rim.color.copy(this.back.uniforms.glow.value).lerp(white, 0.25); this.back.uniforms.much.value = 0.25 + 0.75 * this.dim;
  }
  private draw() {
    const x = this.at.x, near = (thing: THREE.Object3D, at: number, far = 5) => { thing.visible = Math.abs(at - x) < far; };
    near(this.bakes, spots.bakery.x); near(this.brews, spots.brewery.x); near(this.nights, spots.party.x, 6); for (const [id, one] of this.shelved) near(one, one.position.x, 3.6), void id; for (const { mesh } of this.bodies) near(mesh, mesh.getWorldPosition(new THREE.Vector3()).x);
    this.scene.updateMatrixWorld(); this.table.look(this.renderer, this.scene, this.camera); this.renderer.render(this.scene, this.camera);
  }
  private paint(glow: THREE.ColorRepresentation, second: THREE.ColorRepresentation) { const calm = (to: THREE.ColorRepresentation) => { const c = new THREE.Color(to), hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); return new THREE.Color().setHSL(hsl.h, Math.min(0.75, hsl.s), Math.min(0.3, Math.max(0.14, hsl.l * 0.75))); }; this.glowTo.copy(calm(glow)); this.secondTo.copy(calm(second)); this.wake(); }

  go(place: Place) { this.place = place; const spot = (this.goal = spots[place]); this.glowTo.set(spot.glow); this.secondTo.set(spot.second); this.dimTo = place === 'party' && this.spillTo ? 0.42 : 1; if (place === 'bakery' && this.cake) this.tint(this.cake.all.userData.parts as Drop[]); if (place === 'brewery' && this.brewing.length) this.tint(this.brewing); this.wake(); }
  private tint(parts: { what: Ingredient }[]) { this.paint(parts.at(-1)!.what.juice, parts[0]!.what.juice); }

  /* What falls. A few round things on a flat table need no more than this. */
  private fall(dt: number) {
    let moves = false; const p = new THREE.Vector3();
    for (const one of this.bodies) {
      if (one.dies !== undefined && (one.dies -= dt) < 0) { const s = one.mesh.scale; s.multiplyScalar(0.88); if (s.x < 0.02) { one.mesh.removeFromParent(); this.bodies = this.bodies.filter((other) => other !== one); } moves = true; }
      if (one.rests) continue; moves = true; one.v.y -= 7.5 * dt; one.mesh.position.addScaledVector(one.v, dt); one.mesh.rotation.x += one.spin.x * dt; one.mesh.rotation.y += one.spin.y * dt; one.mesh.rotation.z += one.spin.z * dt;
      const far = Math.hypot(one.mesh.position.x / 1.12, one.mesh.position.z / 0.95); if (one.mesh.parent === this.scene && far > 1) { one.v.x -= one.mesh.position.x * 5 * dt; one.v.z -= one.mesh.position.z * 5 * dt; }
      if (one.mesh.position.y < one.floor) { one.mesh.position.y = one.floor; if (one.v.y < 0) one.v.y *= -0.38; one.v.x *= 0.78; one.v.z *= 0.78; one.spin.multiplyScalar(0.6); if (Math.abs(one.v.y) < 0.35) one.v.y = 0; }
      if (one.mesh.position.y <= one.floor + 0.02) { const up = 1 - Math.exp(-dt * 9), r = one.mesh.rotation; r.x -= Math.atan2(Math.sin(r.x), Math.cos(r.x)) * up; r.z -= Math.atan2(Math.sin(r.z), Math.cos(r.z)) * up; one.v.x *= 1 - dt * 3; one.v.z *= 1 - dt * 3; if (one.v.length() < 0.03 && Math.abs(Math.sin(r.x)) + Math.abs(Math.sin(r.z)) < 0.01) one.rests = true; }
    }
    for (let i = 0; i < this.bodies.length; i++) for (let j = i + 1; j < this.bodies.length; j++) { const a = this.bodies[i]!, b = this.bodies[j]!; if (a.rests && b.rests || a.mesh.parent !== b.mesh.parent) continue; p.subVectors(b.mesh.position, a.mesh.position); const d = p.length(), over = a.r + b.r - d; if (over > 0 && d > 0.001) { p.divideScalar(d); p.y *= 0.3; a.mesh.position.addScaledVector(p, -over / 2); b.mesh.position.addScaledVector(p, over / 2); const hit = Math.max(0, a.v.dot(p) - b.v.dot(p)); a.v.addScaledVector(p, -hit * 0.7); b.v.addScaledVector(p, hit * 0.7); a.rests = b.rests = false; } }
    return moves;
  }
  /** Only so many fit on the table. The oldest make room. */
  private tidy() { while (this.parts.size > 14) { const [id, mesh] = this.parts.entries().next().value!; this.parts.delete(id); this.bodies = this.bodies.filter((one) => one.mesh !== mesh); const s = mesh.scale.x; void this.run(0.4, (t) => mesh.scale.setScalar(s * (1 - ease(t) * 0.999))).then(() => mesh.removeFromParent()); } }
  private toss(what: Ingredient, parent: THREE.Object3D, from: THREE.Vector3, v: THREE.Vector3, size: number, dies?: number) { const mesh = fruit(what, size), next = Math.random; mesh.position.copy(from); mesh.rotation.set(next() * 3, next() * 6, next() * 3); parent.add(mesh); this.bodies.push({ mesh, v, spin: new THREE.Vector3(next() * 8 - 4, next() * 6 - 3, next() * 8 - 4), r: 0.235 * size, rests: false, floor: 0, dies }); this.wake(); return mesh; }

  /* Tonight. */
  /** What a title left falls on the table, one after the other. */
  async drops(all: Drop[]) { const next = chance(all.map(({ id }) => id).join()); for (const [i, one] of all.entries()) { const a = (i + 0.5) / all.length * Math.PI * 2 + next(), r = 0.35 + next() * 0.75; const mesh = this.toss(one.what, this.scene, new THREE.Vector3(Math.cos(a) * r * 1.2, 2.4 + next() * 0.7, Math.sin(a) * r * 0.75), new THREE.Vector3(Math.cos(a) * 0.15, -1.5, Math.sin(a) * 0.1), 0.98); this.parts.set(one.id, mesh); this.tidy(); await this.wait(0.17); } if (this.still) for (let i = 0; i < 400 && this.fall(0.016); i++); this.paint(all[0]!.what.juice, all.at(-1)!.what.juice); }
  /** They have gone into something. */
  used(ids: string[]) { for (const id of ids) { const mesh = this.parts.get(id); mesh?.removeFromParent(); this.bodies = this.bodies.filter((one) => one.mesh !== mesh); this.parts.delete(id); } this.wake(); }

  /* The bakery. */
  bowl(all: Drop[]) {
    this.bowls.forEach((bowl, i) => { const has = bowl.userData.id as string | undefined, wants = all[i]; if (has === wants?.id) return; const old = bowl.children[1]; bowl.userData.id = wants?.id; if (old) void this.run(0.18, (t) => old.scale.setScalar(0.9 * (1 - t) + 0.001)).then(() => old.removeFromParent());
      if (wants) { const mesh = fruit(wants.what, 0.9); bowl.add(mesh); void this.run(0.55, (t) => { mesh.position.y = 0.025 + (1 - out(Math.min(1, t * 1.6))) * 1.3 + Math.abs(Math.sin(t * Math.PI * 2)) * 0.09 * (1 - t); mesh.rotation.y = (1 - t) * 2 + i; mesh.scale.setScalar(0.9 * Math.min(1, t * 4)); }); } });
    if (all.length && this.cake) this.clear(); if (all.length) this.tint(all);
  }
  clear() { const old = this.cake; this.cake = undefined; if (old) void this.run(0.35, (t) => { old.all.scale.setScalar(1 - ease(t) * 0.999); }).then(() => old.all.removeFromParent()); }
  async bake(made: Made) {
    this.cake?.all.removeFromParent(); const parts = made.parts, one = (this.cake = cake(made.kind as CakeKind, parts, made.id)), base = this.china.high; one.all.userData.parts = parts; one.all.position.y = base; one.all.rotation.y = 0.35; one.all.scale.setScalar(0.001); one.bare(true); one.run(0.001); this.china.add(one.all);
    // What was in the bowls goes up and round, and into it.
    const lifted = this.bowls.flatMap((bowl) => bowl.children[1] ? [{ mesh: bowl.children[1], from: bowl.children[1].position.clone(), bowl }] : []); this.bowls.forEach((bowl) => { bowl.userData.id = undefined; });
    await Promise.all(lifted.map(({ mesh, from, bowl }, i) => this.run(1.05, (t) => { const e = ease(t), to = new THREE.Vector3(0, base + 0.5, 0).sub(bowl.position).add(new THREE.Vector3(0, 0, -0.05)), a = e * 5 + i * 2.1, r = Math.sin(e * Math.PI) * 0.5; mesh.position.lerpVectors(from, to, e).add(new THREE.Vector3(Math.cos(a) * r, Math.sin(e * Math.PI) * 0.75, Math.sin(a) * r)); mesh.rotation.y = t * 9; mesh.scale.setScalar(0.9 * (1 - ease(clamp((t - 0.72) / 0.28)) * 0.999)); }, i * 0.12))); lifted.forEach(({ mesh }) => mesh.removeFromParent());
    await this.run(0.85, (t) => { const s = back(t); one.all.scale.set(0.35 + 0.65 * Math.min(1.03, back(clamp(t * 1.5))), Math.max(0.01, s), 0.35 + 0.65 * Math.min(1.03, back(clamp(t * 1.5)))); one.all.rotation.y = 0.35 - (1 - out(t)) * 2.4; });
    one.all.traverse((thing) => { if (thing.name === 'glaze') thing.visible = true; }); if (made.kind === 'layer' || made.kind === 'ring' || made.kind === 'naked') await this.run(1.25, (t) => one.run(Math.max(0.001, out(t) * 0.6 + t * 0.4)));
    const things = one.tops.flatMap((top, i) => { top.visible = true; return top.children.map((thing, j) => ({ thing, wait: i * 0.055 + j * 0.05, rest: thing.position.y, size: thing.scale.x })); });
    await Promise.all(things.map(({ thing, wait, rest, size }) => this.run(0.42, (t) => { thing.visible = t > 0; thing.position.y = rest + (1 - out(clamp(t * 1.5))) * 0.75 + Math.abs(Math.sin(t * Math.PI * 1.5)) * 0.05 * (1 - t); thing.scale.setScalar(size * clamp(t * 5)); }, wait)));
    await this.run(0.9, (t) => { one.pull(1, 0.34 * back(t)); one.all.rotation.y = 0.35 - 0.1 * ease(t); });
  }

  /* The brewery. */
  private brewing: Drop[] = []; private juice = new THREE.Color('#a9c4cc');
  /** What is in the jar now. `nights` says how long it has stood. */
  async into(parts: Drop[], nights = 0) {
    const more = parts.length > this.brewing.length, fresh = parts.at(-1); this.brewing = [...parts]; if (this.fresh && parts.length) { const { bottle, pint } = this.fresh; this.fresh = undefined; void this.run(0.4, (t) => { bottle.all.scale.setScalar(1 - t * 0.999); pint.all.scale.setScalar(1 - t * 0.999); }).then(() => { bottle.all.removeFromParent(); pint.all.removeFromParent(); }); void this.run(0.6, (t) => { this.jar.all.position.x = -0.92 * (1 - ease(t)) * Number(this.jar.all.position.x !== 0); }); }
    const from = this.juice.clone(), to = new THREE.Color(parts.length ? juiceOf(parts) : '#a9c4cc'), busy = this.busy, wants = parts.length > 1 && nights >= 0 ? 0.45 + Math.min(nights, 3) * 0.3 : 0, level = this.jarLevel;
    if (more && fresh) { const thing = fruit(fresh.what, 0.85); this.brews.add(thing); await this.run(0.62, (t) => { thing.position.set(0.02, 2.5 - 1.75 * t * t, 0.05); thing.rotation.set(t * 4, t * 3, 0); thing.scale.setScalar(0.85 * (1 - 0.72 * clamp((t - 0.55) / 0.3))); }); thing.removeFromParent(); }
    this.jar.float(parts.map(({ what }) => what)); if (parts.length) this.tint(parts); this.jarLevel = 0.8 + 0.05 * parts.length;
    await this.run(more ? 1.1 : 0.5, (t) => { const e = ease(t); this.juice.lerpColors(from, to, e); this.jar.drink.paint(this.juice); this.busy = busy + (wants - busy) * e; this.jar.fill(level + (this.jarLevel - level) * e + Math.sin(t * 22) * 0.012 * (1 - t), Math.min(1, this.busy)); });
  }
  /** Dark, and light again. */
  async night() { this.dimTo = 0.06; await this.wait(0.8); this.dimTo = 1; await this.wait(0.25); }
  async fill(made: Made) {
    const one = bottle(made), glass = pint(made); this.fresh = { bottle: one, pint: glass }; one.all.position.set(0.22, 0, 0.55); one.all.rotation.y = 0.12; one.lid.visible = false; one.wet.scale.y = 0.001; glass.all.position.set(0.76, 0, 0.85); glass.pour(0); glass.all.visible = false; this.brews.add(one.all, glass.all);
    const x = this.jar.all.position.x, level = this.jarLevel; await this.run(0.7, (t) => { const e = back(t); one.all.scale.setScalar(Math.max(0.001, e)); this.jar.all.position.x = x + (-0.92 - x) * ease(t); });
    await this.run(1.4, (t) => { one.wet.scale.y = Math.max(0.001, ease(t)); this.jar.fill(level * (1 - 0.75 * ease(t)), 1 - t); });
    one.lid.visible = true; const y = one.lid.position.y; await this.run(0.4, (t) => { one.lid.position.y = y + (1 - out(t)) * 0.7; });
    glass.all.visible = true; await this.run(1.3, (t) => { glass.all.scale.setScalar(back(clamp(t * 3))); glass.pour(ease(clamp((t - 0.25) / 0.75))); one.all.rotation.y = 0.12 - 0.3 * ease(t); });
    this.brewing = []; this.busy = 0; this.jar.float([]); await this.run(0.5, (t) => { this.jar.fill(level * 0.25 * (1 - t), 0); }); this.juice.set('#a9c4cc'); this.jar.drink.paint(this.juice); this.jarLevel = 0;
  }

  /* The party. */
  private art(src: string) { const old = this.screen.material.uniforms.map!.value as THREE.Texture | null; new THREE.TextureLoader().load(src, (map) => { map.colorSpace = THREE.SRGBColorSpace; map.minFilter = THREE.LinearFilter; map.generateMipmaps = false; this.screen.material.uniforms.map!.value = map; old?.dispose(); const { canvas, on } = canvasOf(8); on.drawImage(map.image as CanvasImageSource, 0, 0, 8, 8); const d = on.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 256; i += 4) { r += d[i]!; g += d[i + 1]!; b += d[i + 2]!; } const c = new THREE.Color(r / 16320, g / 16320, b / 16320).convertSRGBToLinear(), most = Math.max(c.r, c.g, c.b, 0.01); this.spill.color.copy(c.multiplyScalar(1 / most)); if (this.place === 'party') this.paint(this.spill.color, this.spill.color); this.wake(); }); }
  /** The table is laid for everyone, with what was brought in the middle. */
  lay(art: string, guests: Guest[], made?: Made) {
    this.calm(); this.art(art); for (const { group } of this.guests) group.removeFromParent(); this.brought?.all.removeFromParent(); this.brought = undefined; this.laid.clear();
    this.guests = guests.map((guest, i) => { const a = (i / (guests.length - 1) - 0.5), x = a * 3.25, z = 1.15 - Math.abs(a) * 0.9, group = new THREE.Group(), face = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false })); group.position.set(x, 0, z); const picture = new Image(); picture.onload = () => { const { canvas, on } = canvasOf(192); on.beginPath(); on.arc(96, 96, 92, 0, 7); on.clip(); on.drawImage(picture, 0, 0, 192, 192); face.material.map = textureOf(canvas, true); face.material.needsUpdate = true; this.wake(); }; picture.src = guest.face; face.scale.setScalar(0.26); face.position.set(0, made?.place === 'bakery' ? 0.98 : 0.62, 0); face.renderOrder = 3; group.add(face); this.laid.add(group);
      const dish = made?.place === 'brewery' ? undefined : plate(); if (dish) { dish.scale.setScalar(0.72); group.add(dish); } return { group, face, x, z }; });
    if (made) { const all = new THREE.Group(), one: NonNullable<World['brought']> = { made, all }; if (made.place === 'bakery') { const china = stand(), it = (one.cake = cake(made.kind as CakeKind, made.parts, made.id)); it.cuts.forEach((slice, i) => { slice.visible = i < made.left; }); it.all.position.y = china.high; china.add(it.all); all.add(china); all.scale.setScalar(0.86); } else { one.bottle = bottle(made); all.add(one.bottle.all); all.scale.setScalar(1.12); for (const guest of this.guests) { guest.pint = pint(made); guest.pint.pour(0); guest.group.add(guest.pint.all); guest.pint.all.scale.setScalar(0.62); guest.face.position.y = 0.78; } } all.position.set(0, 0, -0.15); this.laid.add(all); this.brought = one; const s = all.scale.x; void this.run(0.6, (t) => all.scale.setScalar(s * Math.max(0.001, back(t)))); }
    this.wake();
  }
  async begin() { this.spillTo = 5; this.dimTo = 0.42; const u = this.screen.material.uniforms; await this.run(1.4, (t) => { u.on!.value = ease(t); this.spill.intensity = 5 * ease(t); }); }
  /** Everyone gets some: a slice each, or a glass. */
  async serve() {
    const { brought, guests } = this; if (!brought) return;
    if (brought.cake) { const { cake: it } = brought, have = it.cuts.filter(({ visible }) => visible).slice(-guests.length); await this.run(0.5, (t) => { it.cuts.forEach((one, i) => it.pull(i, 0.05 * ease(t))); });
      await Promise.all(guests.map(({ group }, i) => { const slice = have[i]; if (!slice) return; const world = slice.getWorldPosition(new THREE.Vector3()), turned = slice.getWorldQuaternion(new THREE.Quaternion()), size = brought.all.scale.x; group.add(slice); const from = group.worldToLocal(world), mid = slice.userData.mid as number, spin = new THREE.Euler().setFromQuaternion(turned).y, to = mid - Math.PI / 2 + 0.55, off = 0.36 * size; return this.run(0.95, (t) => { const e = ease(t), a = spin + (to - spin) * e; slice.scale.setScalar(size); slice.rotation.y = a; const end = new THREE.Vector3(-Math.cos(mid - a) * off, 0.03, -Math.sin(mid - a) * off); slice.position.lerpVectors(from, end, e); slice.position.y += Math.sin(e * Math.PI) * 0.8; }, i * 0.14); })); it.cuts.forEach((one, i) => { if (one.parent === it.all) it.pull(i, 0); }); }
    else if (brought.bottle) { const it = brought.bottle, all = brought.all, lid = it.lid, y = lid.position.y; await this.run(0.3, (t) => { all.rotation.z = Math.sin(t * 40) * 0.02; }); this.spray(it); void this.run(1.1, (t) => { lid.position.set(t * 1.5, y + t * 3.4 - t * t * 3.2, t * 0.8); lid.rotation.set(t * 9, 0, t * 12); lid.scale.setScalar(1 - clamp((t - 0.8) / 0.2) * 0.999); }); await this.wait(0.5);
      await Promise.all(guests.map((guest, i) => this.run(1.2, (t) => { guest.pint!.pour(ease(t)); }, i * 0.16)).concat(this.run(1.6, (t) => { it.wet.scale.y = Math.max(0.001, 1 - 0.94 * ease(t)); all.rotation.z = Math.sin(t * Math.PI) * -0.12; }))); }
  }
  private spray(it: ReturnType<typeof bottle>) { const juice = juiceOf(this.brought!.made.parts), skin = new THREE.MeshBasicMaterial({ color: mix(juice, '#fff', 0.75) }), shape = new THREE.SphereGeometry(0.012, 8, 6), top = it.all.localToWorld(new THREE.Vector3(0, it.high, 0)).sub(this.nights.position); for (let i = 0; i < 70; i++) { const drop = new THREE.Mesh(shape, skin), a = Math.random() * 7, v = new THREE.Vector3(Math.cos(a) * Math.random() * 0.9, 1.6 + Math.random() * 2.2, Math.sin(a) * Math.random() * 0.9), size = 0.5 + Math.random() * 1.4; this.nights.add(drop); void this.run(0.9 + Math.random() * 0.3, (t) => { drop.position.set(top.x + v.x * t, top.y + v.y * t - 3.6 * t * t, top.z + v.z * t); drop.scale.setScalar(size * (1 - t * 0.9)); }).then(() => drop.removeFromParent()); } }

  /** What it does to the evening. `much` is how strong it is. */
  does(made: Made, much: number, kind = made.does) { this.second = kind === made.does ? made.also : undefined; this.effect = { kind, twist: made.twist, much, since: this.time, made }; this.flakes = 0; this.pulse = 1; this.handed = false; this.won = -1; this.wake(); }
  private handed = true;
  /** What there is to win or to keep is handed out, and the light stops. */
  hand(winner: number) { if (!this.effect || this.handed) return; this.handed = true; for (const kind of ['echo', 'luck'] as const) if (this.effect.kind === kind || this.second === kind) this.deal(kind); if (this.effect.kind === 'dare' || this.second === 'dare') { this.won = winner; const face = this.guests[winner]?.face; if (face) void this.run(0.8, (t) => { face.scale.setScalar(0.26 + 0.14 * back(t)); }, 0.7); } this.wake(); }
  /** Someone reacts. */
  react(by: number) { this.pulse = 1; const { effect, guests } = this, guest = guests[by % Math.max(1, guests.length)]; if (!guest) return; void this.run(0.5, (t) => { guest.face.scale.setScalar(0.26 * (1 + 0.35 * Math.sin(t * Math.PI))); }); if (effect && (effect.kind === 'big' || this.second === 'big')) for (let i = 0; i < 2; i++) { const what = effect.made.parts[(by + i) % effect.made.parts.length]!.what; this.toss(what, this.nights, new THREE.Vector3(guest.x + (Math.random() - 0.5) * 0.3, 0.55, guest.z), new THREE.Vector3((Math.random() - 0.5) * 1.3 - guest.x * 0.35, 3.2 + Math.random() * 1.2, -0.4 - Math.random() * 0.8), 1.15 + effect.much * 1.1, 2.6); } }
  private deal(kind: 'echo' | 'luck') { const map = this.screen.material.uniforms.map!.value as THREE.Texture | null, foil = new THREE.MeshPhysicalMaterial({ color: '#e9b64e', metalness: 1, roughness: 0.18, iridescence: 1, iridescenceIOR: 1.8, emissive: '#7a4a10', emissiveIntensity: 0.6 }); this.guests.forEach(({ x, z }, i) => { const card = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.44, 0.012), foil); card.add(body); if (kind === 'echo' && map) { const face = map.clone(); face.repeat.set(0.38, 1); face.offset.set(0.31, 0); face.needsUpdate = true; const front = new THREE.Mesh(new THREE.PlaneGeometry(0.275, 0.405), new THREE.MeshBasicMaterial({ map: face, toneMapped: false })); front.position.z = 0.0075; card.add(front); } const beside = x + 0.4, front = z + 0.12; card.position.set(beside, 0.24, front); card.rotation.x = -0.12; this.nights.add(card); this.cards.push(card); void this.run(1.5, (t) => { const e = out(t); card.position.y = 0.24 + Math.sin(e * Math.PI) * 0.5; card.rotation.y = (1 - e) * 9 - 0.15; card.scale.setScalar(clamp(t * 3)); }, i * 0.13); }); }
  /** The credits: whatever it was looking for, it has found. */
  async credits(winner: number) { this.hand(winner); if (this.effect) this.effect.ends = this.time; if (this.effect?.kind === 'dare' || this.second === 'dare') await this.wait(1.2); const u = this.screen.material.uniforms; await this.run(1.2, (t) => { u.on!.value = 1 - 0.72 * ease(t); this.spill.intensity = 5 - 3 * ease(t); }); this.dimTo = 0.75; this.wake(); }
  /** Puts everything of the evening away. */
  calm() { this.effect = undefined; this.second = undefined; this.won = -1; this.handed = true; this.flying.visible = false; this.find.intensity = 0; this.spill.intensity = 0; this.spillTo = 0; this.screen.material.uniforms.on!.value = 0; this.cards.forEach((card) => card.removeFromParent()); this.cards = []; if (this.place !== 'party') this.dimTo = 1; this.wake(); }

  /** How much of it there is right now, by when it acts. */
  private share() { const e = this.effect!; const t = this.time - e.since, on = clamp(t / 1.2) * (e.ends === undefined ? 1 : clamp(1 - (this.time - e.ends) / 1.5)); return on * ({ sweet: 1, sour: 0.25 + 0.75 * this.pulse, bitter: 0.2 + 0.8 * clamp(0.5 - Math.sin(t * 0.8) * 0.9), warm: 0.15 + 0.85 * clamp(t / 14), cool: 0.85 }[e.twist]); }
  private live(dt: number) {
    let lives = false; this.pulse *= Math.exp(-dt * 0.9);
    if (this.place === 'brewery' && Math.abs(this.at.x - spots.brewery.x) < 3) { if (this.busy > 0.01 || this.jar.floats.children.length) { this.jar.stir(this.time, 0.4 + this.busy); lives = true; } if (this.fresh?.pint.all.visible) { this.fresh.pint.fizz(this.time); lives = true; } }
    if (this.place !== 'party') return lives && !this.still;
    const u = this.screen.material.uniforms, e = this.effect; if (u.on!.value > 0) { u.time!.value = this.time; lives = true; } for (const { pint } of this.guests) if (pint) { pint.fizz(this.time); }
    if (!e) return lives && !this.still;
    const much = this.share(), is = (kind: Effect) => e.kind === kind || this.second === kind, level = this.spillTo * (u.on!.value as number), flicker = is('ember') ? 1 + 0.12 * Math.sin(this.time * 9) * Math.sin(this.time * 5.3) : 1;
    u.warm!.value = is('ember') ? much : 0; u.cold!.value = is('frost') || is('tide') ? much * 0.7 : 0;
    this.dimTo = e.ends !== undefined ? 0.75 : is('hush') ? 0.42 * (1 - much) + 0.02 : is('ember') ? 0.42 + 0.3 * much * flicker : 0.42; if (e.ends === undefined) this.spill.intensity = level * (is('hush') ? 1 - 0.55 * much : 1) * flicker; for (const { face } of this.guests) face.material.opacity = is('hush') && e.ends === undefined ? 1 - 0.65 * much : 1;
    this.key.color.set('#fff1e0'); if (is('ember')) this.key.color.lerp(new THREE.Color('#ff9a4a'), much * 0.7); if (is('frost')) this.key.color.lerp(new THREE.Color('#bcd8ff'), much * 0.7);
    this.fly(e, much, is); 
    if (is('dare')) { const t = this.time - e.since, many = this.guests.length, to = this.won >= 0 ? this.guests[this.won]! : this.guests[Math.floor((t * 0.8 + Math.sin(t * 1.7)) % many + many) % many]!; const aim = this.find.target.position, x = spots.party.x + to.x; aim.lerp(new THREE.Vector3(x, 0.4, to.z), 1 - Math.exp(-dt * 4)); this.find.position.set(aim.x, 5, 1.6); this.find.intensity = 170 * clamp(t) * (this.won >= 0 ? 1.4 : 0.85); } else this.find.intensity = 0;
    return !this.still && true;
  }
  private seeds = (() => { const next = chance('air'); return Array.from({ length: 420 }, () => [next(), next(), next(), next()] as const); })(); private m = new THREE.Matrix4(); private c = new THREE.Color(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  /** Everything small in the air: sparks, snow, rain, gold. All of it is worked out from the time, so there is nothing to keep. */
  private fly(e: NonNullable<World['effect']>, much: number, is: (kind: Effect) => boolean) {
    const kinds = (['ember', 'frost', 'tide', 'luck'] as const).filter(is), { flying } = this; flying.visible = kinds.length > 0; if (!kinds.length) return; this.flakes = Math.min(1, this.flakes + 0.0009 * much * (1 + e.much));
    this.seeds.forEach(([a, b, c, d], i) => {
      const kind = kinds[i % kinds.length]!, on = c < (0.25 + 0.75 * much) * (0.45 + 0.55 * e.much) ? 1 : 0, x = (a - 0.5) * 7, z = -1.4 + b * 3.4; let size = 0;
      if (kind === 'ember') { const t = (this.time * (0.05 + d * 0.09) + c * 7) % 1; this.p.set(x + Math.sin(this.time * (0.5 + d) + i) * 0.16, t * 3.3, z); size = 0.0095 * (0.5 + d) * Math.sin(t * Math.PI) * on; this.c.set('#ff8a2a').lerp(new THREE.Color('#ffe3a0'), d).multiplyScalar(1 + 0.5 * Math.sin(this.time * 7 + i)); this.s.setScalar(size); }
      else if (kind === 'frost') { const lies = i % 3 === 0; if (lies) { this.p.set(x, 0.006, z); size = 0.026 * (0.5 + d) * clamp(this.flakes * 5 - c * 3); this.s.set(size * 1.6, size * 0.45, size * 1.6); } else { const t = (this.time * (0.06 + d * 0.05) + c * 9) % 1; this.p.set(x + Math.sin(this.time * 0.7 + i) * 0.22, 3.5 * (1 - t), z); size = 0.0135 * (0.5 + d) * on; this.s.setScalar(size); } this.c.set('#eef5ff').multiplyScalar(lies ? 0.55 : 0.95); }
      else if (kind === 'tide') { const t = (this.time * (0.75 + d * 0.35) + c * 5) % 1; this.p.set(x, 3.6 * (1 - t), -1.62 + b * 0.5); size = 0.0032 * on; this.s.set(size, 0.075 + d * 0.06, size).multiplyScalar(on); this.c.set('#a9cfe4').multiplyScalar(0.55); }
      else { const t = (this.time * (0.07 + d * 0.07) + c * 7) % 1; this.p.set(x + Math.cos(this.time + i) * 0.1, 0.1 + t * 2.4, z); size = 0.0125 * (0.4 + d) * Math.max(0, Math.sin(this.time * (3 + d * 4) + i)) * Math.sin(t * Math.PI) * on; this.s.setScalar(size); this.c.set('#ffd97a').lerp(new THREE.Color('#ffffff'), d * 0.5); }
      flying.setMatrixAt(i, this.m.compose(this.p, this.q, this.s)); flying.setColorAt(i, this.c);
    });
    flying.instanceMatrix.needsUpdate = true; if (flying.instanceColor) flying.instanceColor.needsUpdate = true;
  }

  /* The shelf. */
  shelve(all: Made[]) { all.forEach((made, i) => { const mark = `${made.id} ${made.left}`; let one = [...this.shelved.values()].find(({ userData }) => userData.mark === mark); if (!one) { this.shelved.get(made.id)?.removeFromParent(); one = new THREE.Group(); one.userData.mark = mark; if (made.place === 'bakery') { const china = stand(), it = cake(made.kind as CakeKind, made.parts, made.id); it.all.position.y = china.high; it.all.rotation.y = 0.35; it.cuts.forEach((cut, j) => { cut.visible = j < made.left; }); if (made.left === 8) it.pull(1, 0.3); china.add(it.all); one.add(china); } else { const it = bottle(made); if (!made.left) { it.lid.visible = false; it.wet.visible = false; } it.all.scale.setScalar(1.15); it.all.rotation.y = -0.18; one.add(it.all); } this.shelved.set(made.id, one); this.shelfOf.add(one); } one.position.x = spots.shelf.x + i * 1.9; }); this.wake(); }
  show(i: number, made?: Made) { this.shown = Math.max(0, i); if (made && this.place === 'shelf') this.tint(made.parts); this.wake(); }

  /** A small picture of each thing, for the lists. */
  static pictures(all: Ingredient[]): Map<string, string> {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(22, 1, 0.1, 20), key = new THREE.DirectionalLight('#fff1e0', 2.6), out = new Map<string, string>(), box = new THREE.Box3(), mid = new THREE.Vector3(), size = new THREE.Vector3();
    renderer.setSize(132, 132); renderer.toneMapping = THREE.NeutralToneMapping; scene.environment = lamps(renderer); scene.environmentIntensity = 0.75; key.position.set(-2, 4, 3); scene.add(key);
    for (const one of all) { const mesh = fruit(one); scene.add(mesh); box.setFromObject(mesh); box.getCenter(mid); box.getSize(size); const far = Math.max(size.x, size.y, size.z) * 3.05; camera.position.set(mid.x, mid.y + far * 0.42, mid.z + far * 0.92); camera.lookAt(mid); renderer.render(scene, camera); out.set(one.id, renderer.domElement.toDataURL('image/webp', 0.9)); scene.remove(mesh); }
    renderer.dispose(); renderer.forceContextLoss(); return out;
  }
}
