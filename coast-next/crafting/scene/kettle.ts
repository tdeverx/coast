/**
 * The table, the pot on it, and what a hand can do there: shake a poster, throw things in, stir, tip it over, pull a cork, turn the bottle.
 * It says what happened, and never decides what anything is. That is for `play.svelte.ts`.
 */
import * as THREE from 'three';
import type { Effect, Ingredient } from '../ingredients';
import { brew, chance, dropsOf, juiceOf, type Curse, type Drop, type Made } from '../rules';
import { rumble, sounds } from '../sounds';
import { titles, type Watch } from '../titles';
import { bottle, letters, type Bottle } from './bottle';
import { fruit } from './fruit';
import { canvasOf, mix, textureOf } from './make';
import { coin, cork, eyes, level, mouth, pot, puff, rim, spoon } from './pot';
import { lamps, Table, wall } from './room';

export type Step = 'none' | 'pick' | 'shake' | 'throw' | 'stir' | 'pour' | 'cork' | 'look';
type Vec = [number, number, number];
type View = { eye: Vec; to: Vec; fov: number };
const views: Record<string, View> = {
  posters: { eye: [0, 2.35, 7.3], to: [0, 0.98, 0], fov: 32 }, table: { eye: [0, 3.55, 5.5], to: [0, 0.55, 0.3], fov: 32 }, stir: { eye: [0.35, 3.5, 4.0], to: [0.28, 0.62, 0.05], fov: 32 }, pour: { eye: [0.7, 2.6, 7.6], to: [0.65, 1.3, 0.1], fov: 31 },
  cork: { eye: [0, 1.3, 5.1], to: [0, 0.62, 0.9], fov: 28 }, close: { eye: [0, 1.3, 4.95], to: [0, 0.7, 0.9], fov: 28 }, look: { eye: [0, 1.45, 6.1], to: [0, 0.5, 0.9], fov: 29 },
};
const clamp = (t: number, low = 0, high = 1) => Math.max(low, Math.min(high, t)), ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), out = (t: number) => 1 - (1 - t) ** 3, back = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, some = (from: number, to: number) => from + Math.random() * (to - from), TAU = Math.PI * 2;
type Body = { mesh: THREE.Object3D; drop?: Drop; v: THREE.Vector3; spin: THREE.Vector3; r: number; rests: boolean; state: 'free' | 'held' | 'in'; a: number; d: number; size: number; dies?: number; bounce: number; sure?: boolean };
type Bit = { p: THREE.Vector3; v: THREE.Vector3; c: THREE.Color; size: number; life: number; age: number; falls: number; splats?: boolean };
type Poster = { title: Watch; all: THREE.Group; at: THREE.Vector3; to: THREE.Vector3; v: THREE.Vector3; turn: number; left: Drop[]; energy: number; before: THREE.Vector3; gone?: boolean };

export class Kettle {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60); private table = new Table(); private back = wall(); private key = new THREE.SpotLight('#fff1e0', 290, 0, 0.62, 0.8); private fire = new THREE.PointLight('#ff8a3a', 3, 5, 1.7); private flash = new THREE.PointLight('#ffffff', 0, 9, 1.4); private side = new THREE.DirectionalLight('#ffd9c2', 0.9); private find = new THREE.SpotLight('#fff3c8', 0, 0, 0.13, 0.5);
  private pot = pot(); private spoon = spoon(); private steam: THREE.Sprite[] = []; private bubbles: THREE.InstancedMesh; private bubble = Array.from({ length: 46 }, () => ({ x: 0, z: 0, r: 0, t: 9, long: 1 })); private bits: Bit[] = []; private dots: THREE.InstancedMesh; private air: THREE.InstancedMesh; private seeds = (() => { const next = chance('air'); return Array.from({ length: 420 }, () => [next(), next(), next(), next()] as const); })();
  private bodies: Body[] = []; private posters: Poster[] = []; private kept = new THREE.Group(); private keeps = 0;
  private moves = new Set<(dt: number) => boolean>(); private time = 0; private last = 0; private slow = 0; private share = 1; private told = 0; private runs = false; private stops: (() => void)[] = [];
  private view: View = structuredClone(views.posters!); private goal: View = views.posters!; private dim = 1; private dimTo = 1; private glow = new THREE.Color('#7a4a24'); private second = new THREE.Color('#33406e'); private kick = 0; private roll = 0; private rollTo = 0; private lean = new THREE.Vector2();
  private pointer = new THREE.Vector2(0, -2); private ray = new THREE.Raycaster(); private down = false; private held?: Body | Poster; private holds: 'none' | 'poster' | 'thing' | 'spoon' | 'tip' | 'cork' | 'bottle' = 'none'; private from = new THREE.Vector2(); private trail: { p: THREE.Vector3; t: number }[] = []; private near?: Body;
  still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  step: Step = 'none'; heat = 0; private inside: Drop[] = []; private spin = 0; private turns = 0; private turned = 0; private tip = new THREE.Vector2(0.4, 0); private tipTo = new THREE.Vector2(0.4, 0); private auto = 0; private handy = false; private odd = 0; private oddTo = 0; private colours: THREE.Color[] = [new THREE.Color('#1d4d57'), new THREE.Color('#2f7078'), new THREE.Color('#5d9da0')];
  private tilt = 0; private tiltTo = 0; private filled = 0; private pours = false; private bottle?: Bottle & { made: Made; cork: THREE.Mesh; turn: number; turnTo: number; eyes?: ReturnType<typeof eyes> }; private stream: THREE.Mesh; private pull = 0; private slipped = false; private shown = new THREE.Group(); private act?: { kind: Effect; much: number; since: number; made: Made }; private curse?: Curse; private hop = 0; private squeaked = 0; private flakes = 0;

  /** What it has to say. */
  onrest = () => {}; onfell = (_: Drop) => {}; onempty = () => {}; onpick = (_: Watch) => {}; onin = (_: Drop) => {}; onturn = (_: number) => {}; onpour = () => {}; onfull = () => {}; onslip = () => {}; onpop = () => {}; onshow = () => {};

  static async make(element: HTMLElement) { await letters().catch(() => []); const one = new Kettle(element); await one.prepare().catch(() => {}); return one; }
  /** Gets everything ready that only shows up later, so nothing stutters the moment the cork comes out. */
  private async prepare() { const parts = dropsOf(titles[0]!, 0), later = new THREE.Group(), some = [brew(parts), brew(parts, { fate: { grade: 'rare' } })].map((made) => bottle(made).all), hidden = [this.spoon, this.stream, this.air]; later.add(...some, coin(), eyes(0.2, '#fff').all, cork(0.08), ...parts.map(({ what }) => fruit(what, 0.1))); this.scene.add(later); hidden.forEach((one) => { one.visible = true; }); try { await this.renderer.compileAsync(this.scene, this.camera); } finally { hidden.forEach((one) => { one.visible = false; }); later.removeFromParent(); } }
  constructor(private element: HTMLElement) {
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })), { scene, key } = this; this.canvas = renderer.domElement;
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.transmissionResolutionScale = 0.75; scene.environment = lamps(renderer); scene.environmentIntensity = 0.55;
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.normalBias = 0.02; key.shadow.bias = -0.0012; key.shadow.camera.near = 2; key.shadow.camera.far = 14; key.position.set(-2.5, 6, 3.5); this.fire.position.set(0, 0.12, 0.75); this.find.position.set(0, 6, 2.5); this.side.position.set(4, 2.2, 3.4);
    this.spoon.visible = false; this.stream = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ roughness: 0.06, clearcoat: 1, envMapIntensity: 1.2 })); this.stream.visible = false; this.stream.frustumCulled = false;
    this.bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.62, envMapIntensity: 1.6 }), this.bubble.length); this.pot.inside.add(this.bubbles);
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1 }), 520); this.air = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.95 }), this.seeds.length); for (const one of [this.bubbles, this.dots, this.air]) one.frustumCulled = false; this.air.visible = false; this.dots.setColorAt(0, new THREE.Color()); this.bubbles.setColorAt(0, new THREE.Color());
    const cloud = puff(); for (let i = 0; i < 12; i++) { const one = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, transparent: true, depthWrite: false, opacity: 0 })); one.renderOrder = 4; this.steam.push(one); this.pot.all.add(one); }
    scene.add(this.back, this.table, key, key.target, this.fire, this.flash, this.side, this.find, this.find.target, this.pot.all, this.spoon, this.stream, this.dots, this.air, this.kept, this.shown); this.kept.position.z = -1.75;
    element.append(this.canvas); this.canvas.style.cssText = 'display:block;width:100%;height:100%'; this.fit();
    const stop = new AbortController(), { signal } = stop, place = (event: { clientX: number; clientY: number }) => { const box = this.canvas.getBoundingClientRect(); this.pointer.set((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2); this.wake(); };
    window.addEventListener('pointermove', (event) => { place(event); this.moved(); }, { signal }); element.addEventListener('pointerdown', (event) => { place(event); if (event.button) return; this.down = true; this.grab(); }, { signal }); for (const end of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(end, () => { if (this.down) { this.down = false; this.let(); this.wake(); } }, { signal });
    this.stops.push(() => stop.abort()); this.wake();
  }
  stop() { this.renderer.setAnimationLoop(null); this.stops.forEach((stop) => stop()); this.renderer.dispose(); this.canvas.remove(); rumble(0); }
  /** As large as what it stands in. Call it when that changes. */
  fit() { const w = Math.max(1, this.element.clientWidth), h = Math.max(1, this.element.clientHeight), dense = Math.min(devicePixelRatio, 2); this.renderer.setPixelRatio(dense * this.share * Math.min(1, 2600 / (w * dense))); this.renderer.setSize(w, h, false); this.table.size(Math.round(w * 0.55), Math.round(h * 0.55)); this.camera.aspect = w / h; this.wake(); }

  /* Time. */
  private wake() { if (this.runs) return; this.runs = true; this.last = performance.now(); this.renderer.setAnimationLoop(this.tick); }
  private tick = (now: number) => {
    const since = Math.max(0, now - this.last) / 1000, dt = Math.min(0.05, since || 0.016); this.last = now; this.time += dt; this.told += since;
    // Where it cannot keep up it is drawn a little coarser, before a hand feels it.
    this.slow = Math.max(0, this.slow + (since > 0.024 && since < 0.25 ? 1 : -1)); if (this.slow > 40 && this.share * Math.min(devicePixelRatio, 2) > 0.9) { this.slow = 0; this.share -= 0.17; this.fit(); }
    for (const move of this.moves) if (!move(dt)) this.moves.delete(move);
    // Small steps, so what is thrown hard still hits the rim.
    for (let i = 0; i < 3; i++) this.fall(dt / 3); this.hang(dt); this.cook(dt); this.tipOver(dt); this.show(dt); this.fly(dt); this.look(dt);
    this.table.look(this.renderer, this.scene, this.camera); this.renderer.render(this.scene, this.camera);
    if (this.told > 0.25) { this.told = 0; this.onrest(); }
  };
  /** Runs something from 0 to 1. Done when it is over. */
  private run(seconds: number, does: (t: number) => void, wait = 0): Promise<void> { return new Promise((done) => { let t = -wait; if (!wait) does(0); this.moves.add((dt) => { t += dt; if (t < 0) return true; const share = Math.min(1, t / seconds); does(share); if (share === 1) done(); return share < 1; }); this.wake(); }); }
  wait = (seconds: number) => this.run(seconds, () => {});

  private to(view: keyof typeof views) { this.goal = views[view]!; }
  private look(dt: number) {
    const { view, goal, camera, element } = this, k = 1 - Math.exp(-dt * 3.4), narrow = Math.min(2.3, Math.max(1, 1.3 / (element.clientWidth / element.clientHeight)));
    for (const i of [0, 1, 2] as const) { view.eye[i] += (goal.eye[i] - view.eye[i]) * k; view.to[i] += (goal.to[i] - view.to[i]) * k; } view.fov += (goal.fov - view.fov) * k; this.dim += (this.dimTo - this.dim) * (1 - Math.exp(-dt * 5)); this.kick *= Math.exp(-dt * 7); this.roll += (this.rollTo - this.roll) * (1 - Math.exp(-dt * 2.2)); this.lean.lerp(this.down ? this.lean : this.pointer, k * 0.5);
    const shake = this.still ? 0 : this.kick, x = view.eye[0] + this.lean.x * 0.16 + Math.sin(this.time * 71) * shake, y = view.eye[1] + this.lean.y * 0.08 + Math.sin(this.time * 87) * shake; camera.fov = view.fov; camera.up.set(Math.sin(this.roll), Math.cos(this.roll), 0); camera.position.set(x, view.to[1] + (y - view.to[1]) * narrow, view.to[2] + (view.eye[2] - view.to[2]) * narrow); camera.lookAt(view.to[0], view.to[1], view.to[2]); camera.setViewOffset(element.clientWidth, element.clientHeight, 0, element.clientHeight * (0.075 + 0.04 * (1 - Math.cos(this.roll))), element.clientWidth, element.clientHeight); camera.updateMatrixWorld();
    this.key.intensity = 290 * this.dim; this.side.intensity = 0.9 * this.dim; this.scene.environmentIntensity = 0.8 * (0.1 + 0.9 * this.dim); this.back.uniforms.much.value = 0.2 + 0.8 * this.dim; this.back.uniforms.glow.value.lerp(this.glow, k * 0.6); this.back.uniforms.second.value.lerp(this.second, k * 0.6); this.table.shines.glow.value.copy(this.back.uniforms.glow.value);
    this.flash.intensity *= Math.exp(-dt * 4.5); this.find.intensity *= this.act?.kind === 'dare' ? 1 : Math.exp(-dt * 5);
  }
  private paint(glow: THREE.ColorRepresentation, second: THREE.ColorRepresentation) { const calm = (to: THREE.ColorRepresentation) => { const c = new THREE.Color(to), hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); return new THREE.Color().setHSL(hsl.h, Math.min(0.75, hsl.s), clamp(hsl.l * 0.75, 0.14, 0.3)); }; this.glow.copy(calm(glow)); this.second.copy(calm(second)); }

  /* The hand. */
  /** Where it points at, at this height over the table. */
  private at(y: number, into = new THREE.Vector3()) { this.ray.setFromCamera(this.pointer, this.camera); const { origin, direction } = this.ray.ray, t = (y - origin.y) / (Math.abs(direction.y) < 0.02 ? -0.02 : direction.y); return into.copy(origin).addScaledVector(direction, clamp(t, 0, 14)); }
  /** Where it points at, on a wall that stands here. */
  private on(z: number, into = new THREE.Vector3()) { this.ray.setFromCamera(this.pointer, this.camera); const { origin, direction } = this.ray.ray; return into.copy(origin).addScaledVector(direction, (z - origin.z) / direction.z); }
  /** How far something is from it on the screen, in px. */
  private far(p: THREE.Vector3) { const at = p.clone().project(this.camera); return Math.hypot((at.x - this.pointer.x) * this.element.clientWidth, (at.y - this.pointer.y) * this.element.clientHeight) / 2; }
  /** How large something of this size is there. */
  private px(size: number, p: THREE.Vector3) { return size / (2 * Math.tan(this.camera.fov * Math.PI / 360) * p.distanceTo(this.camera.position)) * this.element.clientHeight; }
  private overPot() { const p = this.at(level); return Math.hypot(p.x, p.z) < 0.8; }
  private under(): Body | undefined { const all = this.bodies.filter(({ state, drop, dies }) => state === 'free' && drop && dies === undefined).map((one) => ({ one, far: this.far(one.mesh.position) - this.px(one.r * 1.25, one.mesh.position) })).filter(({ far }) => far < 12).sort((a, b) => a.far - b.far); return all[0]?.one; }
  private poster() { const p = this.on(1.35); return this.posters.find((one) => !one.gone && Math.abs(p.x - one.at.x) < 0.62 && Math.abs(p.y - one.at.y) < 0.9); }
  private moved() {
    if (this.down) { if (this.holds === 'tip') this.tiltTo = clamp((this.pointer.x - this.from.x) * 2.8); return; }
    this.near = this.step === 'throw' || this.step === 'stir' ? this.under() : undefined; const { step } = this;
    const can = step === 'pick' || step === 'shake' ? !!this.poster() : step === 'throw' ? !!this.near : step === 'stir' ? !!this.near || this.overPot() || this.tippable() : step === 'pour' ? this.tippable() || this.overPot() : (step === 'cork' || step === 'look') && this.atBottle();
    this.canvas.style.cursor = can ? 'grab' : '';
  }
  private tippable() { if (!this.bottle || (this.step === 'stir' && this.turns < 2)) return false; const p = this.on(0.4); return (Math.abs(p.x) < 1.25 && p.y > 0 && p.y < 1.5) || (Math.abs(p.x - 1.62) < 0.4 && p.y < 1.6); }
  private atBottle() { const p = this.on(0.9); return Math.abs(p.x) < 0.6 && p.y > -0.1 && p.y < 1.9; }
  private grab() {
    this.from.copy(this.pointer); this.trail = []; const { step } = this; this.auto = 0;
    if (step === 'pick') { const one = this.poster(); if (one) this.choose(one); return; }
    if (step === 'shake') { const one = this.poster(); if (one) { this.held = one; this.holds = 'poster'; } }
    else if (step === 'throw' || step === 'stir') {
      const one = this.under(); if (one) { this.held = one; one.state = 'held'; one.rests = one.sure = false; this.holds = 'thing'; sounds.drop(); }
      else if (step === 'stir' && this.overPot() && this.spoon.visible) { this.holds = 'spoon'; this.handy = true; } else if (this.tippable()) this.holds = 'tip';
    } else if (step === 'pour' && (this.tippable() || this.overPot())) { this.holds = 'tip'; this.from.x -= this.tiltTo / 2.8; }
    else if (step === 'cork' && this.atBottle()) this.holds = 'cork'; else if (step === 'look' && this.atBottle()) this.holds = 'bottle';
    // On the bottle that waits, holding on is enough.
    if (this.holds === 'tip' && Math.abs(this.on(0.4).x - 1.62) < 0.4) { this.holds = 'none'; this.pourIt(); }
    if (this.holds !== 'none') this.canvas.style.cursor = 'grabbing';
  }
  private let() {
    if (this.holds === 'thing') { const one = this.held as Body, [first, last] = [this.trail[0], this.trail.at(-1)]; one.state = 'free'; if (first && last && last.t > first.t) one.v.subVectors(last.p, first.p).divideScalar(Math.max(0.03, last.t - first.t)).clampLength(0, 6); else one.v.set(0, 0, 0); one.v.y = Math.min(2.4, 0.5 + one.v.length() * 0.35); one.spin.set(some(-6, 6), some(-4, 4), some(-6, 6)); this.aim(one); }
    if (this.holds === 'tip' && this.filled < 1 && this.tiltTo < 0.9) this.tiltTo = 0;
    this.holds = 'none'; this.held = undefined; this.canvas.style.cursor = '';
  }
  /** Something thrown about right goes in. Nobody should have to practise. Well beside it still hits the rim, or the table. */
  private aim(one: Body) {
    const p = one.mesh.position, far = Math.hypot(p.x, p.z), fast = Math.hypot(one.v.x, one.v.z); if (this.tilt > 0.05 || fast < 0.9 || far < 0.5) return;
    const off = Math.acos(clamp(-(p.x * one.v.x + p.z * one.v.z) / (far * fast), -1, 1)); if (off > 0.85) return;
    one.v.y = 2.1 + far * 0.35; const t = (one.v.y + Math.sqrt(one.v.y ** 2 + 18 * Math.max(0.02, p.y - level))) / 9, miss = clamp((off - 0.4) * 2.2), side = Math.sign(p.x * one.v.z - p.z * one.v.x) || 1, to = [some(-0.3, 0.3) + (p.z / far) * side * miss, some(-0.25, 0.25) - (p.x / far) * side * miss] as const;
    one.sure = miss < 0.3; one.v.x = (to[0] - p.x) / t; one.v.z = (to[1] - p.z) / t;
  }

  /* The posters. */
  /** One to shake, or a few to choose from. */
  async posts(titles: Watch[], drops: (title: Watch) => Drop[]) {
    const many = titles.length; this.to('posters'); this.dimTo = 1; const images = await Promise.all(titles.map(async (title) => { return textureOf(await printed(title), true); }));
    titles.forEach((title, i) => {
      const all = new THREE.Group(), paper = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 1.62, 16, 24), new THREE.MeshPhysicalMaterial({ map: images[i], emissiveMap: images[i], emissive: '#fff', emissiveIntensity: 0.42, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25, side: THREE.DoubleSide })); paper.castShadow = true; all.add(paper);
      const x = (i - (many - 1) / 2) * 1.42; this.scene.add(all); this.posters.push({ title, all, at: new THREE.Vector3(x, 4.4 + i * 0.4, 1.35), to: new THREE.Vector3(x, 1.5, 1.35), v: new THREE.Vector3(), turn: some(-0.3, 0.3), left: drops(title), energy: 0, before: new THREE.Vector3() });
    });
    this.step = many > 1 ? 'pick' : 'shake'; this.wake();
  }
  private choose(one: Poster) { for (const other of this.posters) if (other !== one) { other.gone = true; other.to.y = 5; } one.to.set(0, 1.5, 1.35); this.step = 'shake'; sounds.drop(); this.onpick(one.title); }
  chooseAny() { const one = this.posters.find(({ gone }) => !gone); if (one && this.step === 'pick') this.choose(one); }
  private hang(dt: number) {
    for (const one of [...this.posters]) {
      const { at, v, all } = one, mine = this.held === one; if (mine) { this.on(1.35, one.to); one.to.y = clamp(one.to.y, 0.9, 2.6); } else if (this.auto && !one.gone && this.step === 'shake') { one.to.set(Math.sin(this.time * 17) * 0.5, 1.5 + Math.sin(this.time * 23) * 0.12, 1.35); }
      else if (!one.gone && this.step === 'shake') one.to.set(Math.max(0, Math.sin(this.time * 1.7) - 0.86) * Math.sin(this.time * 34) * 0.5, 1.5, 1.35);
      const k = mine || this.auto ? 260 : one.gone ? 40 : 70; for (let i = 0; i < 2; i++) { v.addScaledVector(one.to.clone().sub(at), k * dt / 2); v.multiplyScalar(Math.exp(-dt / 2 * (mine ? 20 : 9))); at.addScaledVector(v, dt / 2); }
      const jolt = v.distanceTo(one.before); one.before.copy(v); one.turn += (clamp(-v.x * 0.075, -0.7, 0.7) - one.turn) * (1 - Math.exp(-dt * 14)); all.position.copy(at); all.rotation.set(clamp(v.y * 0.05, -0.4, 0.4), clamp(v.x * 0.06, -0.5, 0.5), one.turn);
      const paper = all.children[0] as THREE.Mesh<THREE.PlaneGeometry>, p = paper.geometry.getAttribute('position')!; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.2 + this.time * 9) * 0.02 * Math.min(4, v.length()) + (p.getX(i) ** 2) * 0.05); p.needsUpdate = true; paper.geometry.computeVertexNormals();
      if (this.step === 'shake' && !one.gone && (mine || this.auto)) { one.energy += Math.max(0, jolt - 0.25); if (jolt > 1.4 && Math.random() < 0.4) sounds.shake(); if (one.energy > 6 && one.left.length) { one.energy = 0; this.shed(one); } }
      if (one.gone && at.y > 4.2) { all.removeFromParent(); this.posters = this.posters.filter((other) => other !== one); paper.geometry.dispose(); }
    }
  }
  private shed(one: Poster) {
    const drop = one.left.shift()!, side = one.left.length % 2 ? 1 : -1; this.toss(drop.what, new THREE.Vector3(one.at.x + some(-0.3, 0.3), one.at.y - 0.5, 1.45), new THREE.Vector3(side * some(0.7, 1.7), some(0.6, 1.6), some(-0.5, 0.35)), { drop }); sounds.drop(); this.onfell(drop);
    if (!one.left.length) { one.gone = true; one.to.set(one.at.x, 5, 1.35); this.auto = 0; if (this.held === one) this.let(); this.step = 'none'; void this.wait(0.7).then(() => { this.to('table'); this.step = 'throw'; this.onempty(); }); }
  }
  shakeIt() { if (this.step === 'shake') this.auto = 1; }

  /* What lies on the table, and what is thrown. */
  private toss(what: Ingredient, from: THREE.Vector3, v: THREE.Vector3, { drop, size = 0.92, dies, bounce = 0.42, mesh = fruit(what, size) as THREE.Object3D }: { drop?: Drop; size?: number; dies?: number; bounce?: number; mesh?: THREE.Object3D } = {}) { mesh.position.copy(from); mesh.rotation.set(some(0, 3), some(0, 6), some(0, 3)); this.scene.add(mesh); const one: Body = { mesh, drop, v, spin: new THREE.Vector3(some(-6, 6), some(-4, 4), some(-6, 6)), r: 0.22 * size, rests: false, state: 'free', a: 0, d: 0, size: mesh.scale.x, dies, bounce }; this.bodies.push(one); this.wake(); return one; }
  private drops(one: Body) { one.mesh.removeFromParent(); this.bodies = this.bodies.filter((other) => other !== one); if (this.held === one) { this.held = undefined; this.holds = 'none'; } }
  private fall(dt: number) {
    const hand = new THREE.Vector3(), tipped = this.tilt > 0.03 || !this.pot.all.visible, away = this.pot.all.position.x;
    for (const one of [...this.bodies]) {
      const { mesh, v } = one, p = mesh.position; if (one.dies !== undefined && (one.dies -= dt) < 0) { mesh.scale.multiplyScalar(Math.exp(-dt * 8)); if (mesh.scale.x < 0.03) { this.drops(one); continue; } }
      if (one.state === 'in') continue;
      if (one.state === 'held') { this.at(1.34, hand); hand.x = clamp(hand.x, -2.6, 2.6); hand.z = clamp(hand.z, -1.6, 2.6); const before = p.clone(); p.lerp(hand, 1 - Math.exp(-dt * 26)); before.sub(p).negate().divideScalar(dt); mesh.rotation.z += (-before.x * 0.12 - mesh.rotation.z) * (1 - Math.exp(-dt * 9)); mesh.rotation.x += (before.z * 0.12 - mesh.rotation.x) * (1 - Math.exp(-dt * 9)); this.trail.push({ p: p.clone(), t: this.time + this.trail.length * 1e-5 }); while (this.trail.length > 2 && this.trail.at(-1)!.t - this.trail[0]!.t > 0.09) this.trail.shift(); mesh.scale.setScalar(mesh.scale.x + (one.size * 1.12 - mesh.scale.x) * 0.2); continue; }
      if (one.dies === undefined || one.dies > 0) { const want = one.size * (this.near === one && !this.down ? 1.14 : 1); mesh.scale.setScalar(mesh.scale.x + (want - mesh.scale.x) * (1 - Math.exp(-dt * 14))); }
      if (one.rests) continue; const y = p.y; v.y -= 9 * dt; p.addScaledVector(v, dt); mesh.rotation.x += one.spin.x * dt; mesh.rotation.y += one.spin.y * dt; mesh.rotation.z += one.spin.z * dt;
      if (p.y < 0) one.sure = false;
      if (!tipped && Math.abs(away) < 0.05) {
        const d = Math.hypot(p.x, p.z), inX = d > 0.001 ? p.x / d : 1, inZ = d > 0.001 ? p.z / d : 0;
        if (one.drop && y >= level && p.y < level && d < mouth && (this.step === 'throw' || this.step === 'stir') && this.inside.length < 5) { this.sink(one); continue; }
        // The rim, and the side of the pot.
        if (one.sure) { /* On its way in. */ } else if (p.y > 0.86 && p.y < rim + one.r * 0.8 && Math.abs(d - 0.83) < one.r * 0.75) { const way = d > 0.83 ? 1 : -1, into = v.x * inX + v.z * inZ; if (into * way < 0.5) { v.x += inX * (way * 0.9 - into * 1.3); v.z += inZ * (way * 0.9 - into * 1.3); } if (v.y < 0) { if (v.y < -1) { sounds.clink(); this.hop = Math.max(this.hop, 0.2); } v.y *= -0.45; } p.y = Math.max(p.y, rim); }
        else if (p.y <= 0.9 && d < 0.88 + one.r && (p.y < level - 0.15 || d > mouth)) { const into = v.x * inX + v.z * inZ; p.x = inX * (0.88 + one.r); p.z = inZ * (0.88 + one.r); if (into < 0) { if (into < -1) sounds.clink(); v.x -= inX * into * 1.5; v.z -= inZ * into * 1.5; } }
      }
      const wide = Math.hypot(p.x / 2.15, (p.z - 0.35) / 1.45); if (wide > 1 && !one.dies) { v.x -= p.x * 5 * dt; v.z -= (p.z - 0.35) * 5 * dt; }
      if (p.z < -0.6 && Math.abs(p.x) < 1.25) v.x += (p.x < 0 ? -1 : 1) * 7 * dt; // Nor behind the pot.
      if (p.z > 1.35 && v.z > -0.4 && !one.dies) v.z -= (p.z - 1.35 + 0.1) * 40 * dt; // Not under the words.
      if (p.y < 0) { p.y = 0; if (v.y < -0.8) sounds.land(clamp(-v.y / 5) * (one.size > 1.2 ? 1.6 : 1)); if (v.y < 0) v.y *= -one.bounce; v.x *= 0.78; v.z *= 0.78; one.spin.multiplyScalar(0.6); if (Math.abs(v.y) < 0.4) v.y = 0; }
      if (p.y <= 0.02) { const up = 1 - Math.exp(-dt * 9), r = mesh.rotation; r.x -= Math.atan2(Math.sin(r.x), Math.cos(r.x)) * up; r.z -= Math.atan2(Math.sin(r.z), Math.cos(r.z)) * up; v.x *= 1 - dt * 3; v.z *= 1 - dt * 3; if (v.length() < 0.03 && Math.abs(Math.sin(r.x)) + Math.abs(Math.sin(r.z)) < 0.01 && wide < 1.05 && (p.z > -0.6 || Math.abs(p.x) > 1.25)) one.rests = true; }
    }
    const p = hand; for (let i = 0; i < this.bodies.length; i++) for (let j = i + 1; j < this.bodies.length; j++) { const a = this.bodies[i]!, b = this.bodies[j]!; if (a.state !== 'free' || b.state !== 'free' || (a.rests && b.rests)) continue; p.subVectors(b.mesh.position, a.mesh.position); const d = p.length(), over = a.r + b.r - d; if (over > 0 && d > 0.001) { p.divideScalar(d); p.y *= 0.3; a.mesh.position.addScaledVector(p, -over / 2); b.mesh.position.addScaledVector(p, over / 2); const hit = Math.max(0, a.v.dot(p) - b.v.dot(p)); a.v.addScaledVector(p, -hit * 0.7); b.v.addScaledVector(p, hit * 0.7); a.rests = b.rests = false; } }
  }
  private sink(one: Body) {
    const p = one.mesh.position, hard = clamp(-one.v.y / 4, 0.4, 1.3); one.state = 'in'; one.a = Math.atan2(p.z, p.x); one.d = Math.min(0.55, Math.hypot(p.x, p.z)); this.inside.push(one.drop!); this.pot.splash(p.x, p.z, hard * 1.6, this.time); this.hop = 0.35; this.kick = Math.max(this.kick, 0.012); this.spin += some(-0.5, 0.5); sounds.splash();
    const { what } = one.drop!, juice = juiceOf(this.inside.map((drop) => ({ what: drop.what }))); this.burst(new THREE.Vector3(p.x, level + 0.02, p.z), what.juice, 34, 2.3 * hard, 0.021); this.burst(new THREE.Vector3(p.x, level + 0.02, p.z), mix(juice, '#fff', 0.3), 12, 1.6 * hard, 0.028);
    this.colours = [mix(juice, '#000', 0.25), new THREE.Color(this.inside.at(-2)?.what.juice ?? juice), new THREE.Color(what.juice)]; this.paint(what.juice, juice); one.mesh.userData.sunk = this.time; this.onin(one.drop!);
  }
  /** Three of what lies there fly in, one after the other. */
  async throwIn(many = 3) { const free = this.bodies.filter(({ state, drop, dies }) => state === 'free' && drop && dies === undefined).sort(() => Math.random() - 0.5).slice(0, many); for (const one of free) { const p = one.mesh.position, t = 0.95; one.rests = false; one.sure = true; p.y = Math.max(p.y, 0.05); one.v.set((some(-0.2, 0.2) - p.x) / t, (rim - p.y + 0.5 * 9 * t * t) / t, (some(-0.2, 0.2) - p.z) / t); one.spin.set(some(-9, 9), 3, some(-9, 9)); sounds.drop(); await this.wait(0.42); } }

  /* Stirring. */
  /** The spoon drops in, and the pot waits for a hand. */
  ready() { this.step = 'stir'; this.bodies.filter(({ state, drop }) => drop && state === 'free').forEach((one, i) => { const { x, y, z } = one.mesh.position, to = [-1.62 - i * 0.12, 0.25 + i * 0.75] as const; one.rests = true; one.v.set(0, 0, 0); void this.run(0.6, (t) => { if (one.state === 'free') one.mesh.position.set(x + (to[0] - x) * ease(t), y * (1 - t) + Math.sin(t * Math.PI) * 0.25, z + (to[1] - z) * ease(t)); }); }); this.to('stir'); this.turns = this.turned = 0; this.spoon.visible = true; this.spoon.scale.setScalar(1); sounds.clink(); const y = this.spoon.position; void this.run(0.5, (t) => { y.y = level - 0.1 + (1 - out(t)) * 1.7; }).then(() => { this.pot.splash(this.tip.x, this.tip.y, 0.8, this.time); sounds.splash(); }); }
  /** It turns by itself, this many times round. */
  stirIt(times: number) { if (this.step === 'stir') this.auto = this.turned + times * TAU; }
  /** There is something in it, or there is not. */
  set something(is: boolean) { this.oddTo = is ? 1 : 0; if (is) { sounds.something(); this.kick = Math.max(this.kick, 0.01); } }
  /** It could not be held any longer. */
  async overboil() { this.auto = 0; this.holds = 'none'; this.oddTo = 1; this.step = 'none'; this.heat = 1; this.kick = 0.07; this.hop = 1; sounds.over(); const from = (r: number) => { const a = some(0, TAU); return new THREE.Vector3(Math.cos(a) * r, rim, Math.sin(a) * r); }; for (let i = 0; i < 9; i++) { this.burst(from(0.6), mix(this.colours[i % 3]!, '#fff', 0.35), 26, 3, 0.04, true); this.pot.splash(some(-0.4, 0.4), some(-0.4, 0.4), 2, this.time); this.kick = 0.05; await this.wait(0.1); } this.step = 'pour'; this.spinOut(); this.to('pour'); this.dimTo = 0.6; }
  private cook(dt: number) {
    const { pot: one, tip, tipTo } = this, u = one.uniforms, stirs = this.step === 'stir' && (this.holds === 'spoon' || this.auto > 0);
    if (this.holds === 'spoon') { const p = this.at(level); tipTo.set(p.x, p.z).clampLength(0, 0.52); } else if (this.auto) { const a = Math.atan2(tip.y, tip.x) + 0.62; tipTo.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46); } else if (Math.abs(this.spin) > 0.2) { const a = Math.atan2(tip.y, tip.x) + this.spin * 0.05; tipTo.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42); }
    const before = Math.atan2(tip.y, tip.x), r = tip.length(); tip.lerp(tipTo, 1 - Math.exp(-dt * (this.auto ? 11 : 20))); const step = Math.atan2(Math.sin(Math.atan2(tip.y, tip.x) - before), Math.cos(Math.atan2(tip.y, tip.x) - before));
    if (stirs && r > 0.14) { this.spin += (clamp(step / dt, -9, 9) - this.spin) * (1 - Math.exp(-dt * 2.4)); this.turned += Math.abs(step); if (Math.floor(this.turned / TAU) > this.turns) { this.turns++; sounds.turn(this.turns); this.onturn(this.turns); } if (this.auto && this.turned >= this.auto) this.auto = 0; }
    this.spin *= Math.exp(-dt * (stirs ? 0.1 : 0.75)); this.odd += (this.oddTo - this.odd) * (1 - Math.exp(-dt * 6)); const hot = this.heat, wild = clamp((hot - 0.5) * 2);
    u.time.value = this.time; u.spin.value = this.spin; u.turned.value -= this.spin * dt; u.heat.value += (hot - u.heat.value) * (1 - Math.exp(-dt * 2.5)); u.odd.value = this.odd * (0.8 + 0.2 * Math.sin(this.time * 6)); u.foam.value += ((this.inside.length ? 0.45 + hot * 0.5 : 0) - u.foam.value) * (1 - Math.exp(-dt * 2)); u.dimmed.value = 0.25 + 0.75 * this.dim;
    // While it is stirred it keeps changing its mind about its colour.
    [u.a, u.b, u.c].forEach((colour, i) => { const want = this.colours[i]!.clone(); if (hot > 0.05) want.offsetHSL(Math.sin(this.time * 0.9 + i * 2.1) * 0.09 * Math.min(1, hot * 2.4), 0, Math.sin(this.time * 1.3 + i) * 0.03); colour.value.lerp(want, 1 - Math.exp(-dt * 3.2)); });
    one.burn(u.heat.value, this.time); this.fire.intensity = (1.6 + hot * 3.4) * (0.85 + 0.15 * Math.sin(this.time * 13) * Math.sin(this.time * 7.3)) * Number(one.all.visible); if (one.all.visible) rumble(this.step === 'stir' || this.step === 'none' || this.step === 'pour' ? hot : 0);
    this.hop *= Math.exp(-dt * 5); const shiver = this.still ? 0 : wild * wild * 0.012 + this.hop * 0.02; one.all.position.y = Math.abs(Math.sin(this.time * 31)) * shiver; if (this.tilt < 0.01) one.body.rotation.z = Math.sin(this.time * 37) * shiver * 1.2;
    if (this.spoon.visible && this.step !== 'none') { this.spoon.position.x = tip.x; this.spoon.position.z = tip.y; this.spoon.rotation.set(tip.y * 0.25, -0.35 - tip.y * 0.5, -tip.x * 0.32 - 0.05); }
    for (const body of this.bodies) if (body.state === 'in') { body.a += this.spin * dt * (1.25 - body.d); body.d += (0.4 - body.d) * dt * 0.3; const gone = clamp(hot * 1.25 - 0.05), age = this.time - (body.mesh.userData.sunk as number), sunk = -0.24 * Math.exp(-age * 2.2) * Math.cos(age * 7); body.mesh.position.set(Math.cos(body.a) * body.d, level - 0.1 + sunk + Math.sin(this.time * 2.3 + body.a) * 0.014 - gone * 0.06, Math.sin(body.a) * body.d); body.mesh.rotation.y -= this.spin * dt * 0.8; body.mesh.rotation.x = Math.sin(this.time * 1.7 + body.d * 9) * 0.2; body.mesh.scale.setScalar(Math.max(0.001, body.size * 0.86 * (1 - gone))); body.mesh.visible = this.tilt < 0.25 && gone < 0.98; }
    const m = new THREE.Matrix4(), c = mix(u.c.value, '#fff', 0.35); this.bubble.forEach((b, i) => { b.t += dt / b.long; if (b.t > 1) { const lively = this.inside.length ? 0.12 + hot * 1.1 : 0; if (Math.random() < lively * dt * 5 && this.step !== 'cork' && this.tilt < 0.1) { const a = some(0, TAU), d = Math.sqrt(Math.random()) * 0.68; Object.assign(b, { x: Math.cos(a) * d, z: Math.sin(a) * d, r: some(0.018, 0.04 + hot * 0.07), t: 0, long: some(0.35, 0.9) }); if (Math.random() < 0.6) sounds.blip(hot); } } const size = b.t < 1 ? b.r * Math.sin(Math.min(1, b.t * 1.25) * Math.PI * 0.62) * (b.t > 0.94 ? 1.25 : 1) : 0; const a = this.spin * 0.4 * dt; [b.x, b.z] = [b.x * Math.cos(a) - b.z * Math.sin(a), b.x * Math.sin(a) + b.z * Math.cos(a)]; this.bubbles.setMatrixAt(i, m.makeScale(size, size, size).setPosition(b.x, 0.004, b.z)); this.bubbles.setColorAt(i, c); }); this.bubbles.instanceMatrix.needsUpdate = true; this.bubbles.instanceColor!.needsUpdate = true;
    this.steam.forEach((puff, i) => { const t = (this.time * 0.16 + i / this.steam.length) % 1; puff.position.set(Math.sin(i * 2.4 + t * 2) * 0.35, rim + t * 1.5, Math.cos(i * 1.9) * 0.3); puff.scale.setScalar(0.5 + t * 1.2); puff.material.opacity = Math.sin(t * Math.PI) * (0.03 + hot * 0.16) * Number(this.inside.length > 0) * (this.tilt < 0.2 ? 1 : 0); puff.material.color.copy(c); });
  }

  /* Pouring. */
  /** An empty bottle comes and stands beside it. */
  async stands(made: Made) { if (this.bottle) return; this.put(made); const { all } = this.bottle!; all.position.set(3.6, 0, 0.42); sounds.keep(); await this.run(0.7, (t) => { all.position.x = 1.62 + (1 - back(t)) * 2; all.rotation.z = Math.sin(t * Math.PI * 3) * 0.06 * (1 - t); }); }
  private put(made: Made) { const one = bottle(made), stopper = cork(one.mouth); one.lid.removeFromParent(); one.wet.scale.y = 0.001; stopper.position.y = one.high; stopper.visible = false; one.all.add(stopper); this.scene.add(one.all); this.bottle = { ...one, made, cork: stopper, turn: 0, turnTo: 0 }; }
  /** It is decided now: what is in the pot goes in this one. */
  becomes(made: Made) { const at = this.bottle?.all.position.clone() ?? new THREE.Vector3(1.62, 0, 0.42); this.bottle?.all.removeFromParent(); this.put(made); this.bottle!.all.position.copy(at); }
  pourIt() { if (this.step === 'stir' || this.step === 'pour') { this.holds = 'none'; this.auto = 0; this.tiltTo = 1; } }
  private tipOver(dt: number) {
    const { pot: { body, inside }, bottle: one } = this; if (this.step !== 'stir' && this.step !== 'pour' && this.tilt < 0.001) { this.stream.visible = false; return; }
    if (this.holds === 'tip' || this.step === 'pour') this.moved();
    if (this.step === 'stir' && this.tiltTo > 0.16) { this.step = 'pour'; this.to('pour'); this.dimTo = 0.6; this.spinOut(); this.onpour(); }
    this.tilt += (this.tiltTo - this.tilt) * (1 - Math.exp(-dt * 6)); const t = this.tilt, up = ease(clamp(t * 1.4)), turn = -t * (0.55 + 0.55 * this.filled), reach = one ? one.all.position.x - 0.3 : 1.3, high = one ? one.high + 0.4 : 1.5;
    // Its lip goes to just over the bottle, and the pot turns round that.
    if (t > 0.01) { const x = 0.86 + (reach - 0.86) * up, y = 1.03 + (high - 1.03) * up; body.rotation.z = turn; body.position.set(x - Math.cos(turn) * 0.86 + Math.sin(turn) * 1.03, y - Math.sin(turn) * 0.86 - Math.cos(turn) * 1.03, 0.42 * up); } else body.position.set(0, 0, 0);
    inside.position.y = level - this.filled * 0.42; inside.rotation.z = -turn * 0.6; const small = 1 - this.filled * 0.28; inside.scale.set(small * (1 - t * 0.12), 1, small);
    const flows = t > 0.62 && this.step === 'pour' && this.filled < 1 && one; this.stream.visible = !!flows; if (!flows) return;
    const lip = body.localToWorld(new THREE.Vector3(0.84, 1.02, 0)), end = new THREE.Vector3(one.all.position.x, one.high * 0.985, one.all.position.z), wide = 0.03 + 0.022 * clamp((t - 0.6) * 3), many = 14, path = new THREE.CatmullRomCurve3(Array.from({ length: many }, (_, i) => { const s = i / (many - 1); return new THREE.Vector3(lip.x + (end.x - lip.x) * Math.min(1, s * 1.5 - s * s * 0.5) , lip.y + (end.y - lip.y) * s ** 1.7, lip.z + (end.z - lip.z) * s + Math.sin(this.time * 13 + s * 8) * 0.004); }));
    this.stream.geometry.dispose(); this.stream.geometry = new THREE.TubeGeometry(path, 26, wide, 12); const skin = this.stream.material as THREE.MeshPhysicalMaterial; skin.color.copy(this.pot.uniforms.b.value).lerp(this.pot.uniforms.c.value, 0.5 + 0.5 * Math.sin(this.time * 3)); skin.emissive.copy(skin.color).multiplyScalar(0.18 + this.odd * 0.3);
    if (!this.pours) { this.pours = true; sounds.splash(); } this.filled = Math.min(1, this.filled + dt * 0.5 * clamp((t - 0.5) * 2)); one.wet.scale.y = Math.max(0.001, ease(this.filled) * 0.5 + this.filled * 0.5); one.drink.paint(mix(one.own, skin.color, 0.4)); if ((this.squeaked += dt) > 0.085) { this.squeaked = 0; sounds.fill(this.filled); } if (Math.random() < 0.35) this.burst(end.clone().setY(end.y + 0.02), skin.color, 1, 0.7, 0.012);
    if (this.filled === 1) { this.step = 'none'; this.holds = 'none'; this.canvas.style.cursor = ''; void this.close(); }
  }
  private spinOut() { const { spoon: one } = this, from = one.position.clone(); this.auto = 0; void this.run(0.5, (t) => { one.position.set(from.x - t * 2.2, from.y + t * 1.6 - t * t * 0.6, from.z); one.rotation.z = t * 2.4; one.scale.setScalar(1 - ease(clamp((t - 0.6) / 0.4)) * 0.999); }).then(() => { one.visible = false; }); }
  /** The cork goes in, and there it stands, on its own. */
  private async close() {
    const one = this.bottle!, { all, cork: stopper } = one, { all: big } = this.pot; this.tiltTo = 0; await this.wait(0.35); stopper.visible = true; await this.run(0.26, (t) => { stopper.position.y = one.high + (1 - t * t) * 1.1; }); sounds.cork(); this.kick = 0.018; this.burst(all.position.clone().setY(one.high), one.juice, 10, 1.2, 0.012); this.onfull();
    for (const body of this.bodies) if (!body.drop || body.state === 'in') body.dies = 0; this.bodies.filter(({ state }) => state === 'in').forEach((body) => this.drops(body)); this.to('cork'); this.dimTo = one.made.grade === 'plain' ? 0.62 : 0.5; const from = all.position.clone();
    const laid = this.bodies.map((body) => ({ body, x: body.mesh.position.x, z: body.mesh.position.z })); await this.run(0.95, (t) => { const e = ease(t); all.position.set(from.x * (1 - e), Math.sin(t * Math.PI) * 0.35, from.z + (0.9 - from.z) * e); all.rotation.y = -(1 - e) * 3; big.position.x = -e * 4.6; big.position.z = -e * 0.8; for (const { body, x, z } of laid) body.mesh.position.set(x + (x < 0 ? -1 : 1) * e * 2.6, body.mesh.position.y, z - e * 0.6); }); big.visible = false; rumble(0); all.rotation.y = 0;
    sounds.land(0.6); this.pull = 0; this.slipped = false; this.squeaked = 0; this.step = 'cork';
  }

  /* The cork, and what it was. */
  corkIt() { if (this.step === 'cork') this.auto = 1; }
  private show(dt: number) {
    const one = this.bottle; if (!one || !['cork', 'look'].includes(this.step)) return; const { all, cork: stopper, made } = one, strange = made.grade !== 'plain';
    if (this.step === 'cork') {
      const want = this.holds === 'cork' ? clamp((this.pointer.y - this.from.y) * 2.1, 0, 1.4) : this.auto ? Math.min(1.4, this.pull + dt * 1.6) : 0; if (this.auto && this.slipped && this.pull < 0.02) this.auto = 1;
      this.pull += (want - this.pull) * (1 - Math.exp(-dt * (want > this.pull ? 5 : 9))); const { pull } = this, tremble = this.still ? 0 : pull * pull * 0.012 + (strange ? 0.0035 : 0.0012); stopper.position.y = one.high + 0.105 * pull; stopper.rotation.z = Math.sin(this.time * 47) * tremble * 3; all.position.x = Math.sin(this.time * 61) * tremble; all.rotation.z = Math.sin(this.time * 53) * tremble; all.scale.set(1 - pull * 0.02, 1 + pull * 0.045, 1 - pull * 0.02); if (pull > 0.12) { this.to('close'); this.dimTo = (strange ? 0.26 : 0.5) - pull * 0.1; }
      one.drink.paint(mix(one.own, one.juice, 0.3 + 0.3 * Math.sin(this.time * 2)).offsetHSL(Math.sin(this.time * (1.5 + pull * 5)) * 0.08, 0, 0)); if (Math.abs(pull - this.squeaked) > 0.075) { if (pull > this.squeaked) sounds.squeak(pull); this.squeaked = pull; }
      // Something that is not ordinary does not come out at the first pull.
      if (pull > 0.9 && strange && !this.slipped) { this.slipped = true; this.holds = 'none'; this.pull = 0.75; this.from.y = this.pointer.y; sounds.slip(); this.kick = 0.035; this.dimTo = 0.16; this.auto = 0; const again = this.down ? 0 : 1; this.onslip(); void this.wait(0.55).then(() => { if (this.step !== 'cork') return; if (this.down) { this.from.y = this.pointer.y - 0.05; this.holds = 'cork'; } else this.auto = again; }); }
      else if (pull > 0.9) void this.bang();
    } else {
      if (this.holds === 'bottle') { one.turnTo = (this.pointer.x - this.from.x) * 5 + this.turnedFrom; } else this.turnedFrom = one.turnTo;
      one.turn += (one.turnTo - one.turn) * (1 - Math.exp(-dt * 10)); all.rotation.y = one.turn + Math.sin(this.time * 0.7) * 0.05;
      if (this.curse === 'jumps' && !this.still) { const t = this.time % 1.15 / 0.5, h = t < 1 ? Math.sin(t * Math.PI) : 0; all.position.y = h * 0.34; all.scale.set(1 + h * -0.04, 1 + h * 0.08 - (t < 1 ? 0 : 0.05 * Math.exp(-(t - 1) * 9)), 1 - h * 0.04); if (t < dt * 2) { sounds.boing(); for (const body of this.bodies) if (body.rests) { body.rests = false; body.v.y = some(1.4, 2.4); } } }
      if (one.eyes) { one.eyes.look(this.on(3.2)); one.eyes.blink(Math.max(0, 1 - Math.abs((this.time % 3.7) - 0.12) / 0.12)); }
    }
  }
  private turnedFrom = 0;
  private async bang() {
    const one = this.bottle!, { all, cork: stopper, made, ink } = one, { grade } = made; this.step = 'none'; this.holds = 'none'; this.auto = 0; this.canvas.style.cursor = ''; sounds.pop(); all.scale.setScalar(1); all.rotation.z = 0; all.position.x = 0; this.onpop();
    const bright = grade === 'rare' ? '#ffd77a' : grade === 'cursed' ? '#8dff9a' : css(mix(one.juice, '#fff', 0.5)), top = new THREE.Vector3(0, one.high, 0.9), side = Math.random() < 0.5 ? -1 : 1; this.kick = 0.09; this.flash.color.set(bright); this.flash.position.set(0, one.high + 0.2, 1.7); this.flash.intensity = grade === 'plain' ? 14 : 30; this.dim = 1.5; this.dimTo = grade === 'cursed' ? 0.62 : 0.95;
    this.scene.attach(stopper); void this.run(1.05, (t) => { stopper.position.set(side * t * 1.7, one.high + 0.1 + t * 5.4 - t * t * 2.6, 0.9 + t * 3.1); stopper.rotation.set(t * 13, 0, t * 17 * side); }).then(() => stopper.removeFromParent());
    one.drink.paint(one.own); one.wet.scale.y = 0.93; const foam = mix(one.juice, '#fff', 0.3); this.burst(top, foam, 130, 4.4, 0.019, true); void (async () => { for (let i = 0; i < 9; i++) { await this.wait(0.05); this.burst(top, i % 3 ? foam : new THREE.Color(bright), 24, 3.6 - i * 0.3, 0.016, true); } })();
    sounds[grade](); this.paint(grade === 'rare' ? '#e09a2c' : grade === 'cursed' ? '#2c7a45' : made.parts.at(-1)!.what.juice, grade === 'cursed' ? '#4a2a7a' : grade === 'rare' ? '#a8431c' : made.parts[0]!.what.juice); await this.wait(0.28); this.to('look');
    void this.run(grade === 'plain' ? 0.75 : 1.15, (t) => { ink.inked.value = ease(t); }); if (grade !== 'plain') void this.run(1.1, (t) => { all.rotation.y = (1 - out(t)) * -TAU; all.position.y = Math.sin(t * Math.PI) * 0.22; });
    this.confetti(made); await this.wait(grade === 'plain' ? 0.45 : 0.85); if (this.bottle !== one) return; one.turn = one.turnTo = 0; this.step = 'look'; this.onshow(); if (made.curse) this.goesWrong(made.curse); else this.does(made);
  }
  private confetti(made: Made) { const all = made.parts; for (let i = 0; i < (made.grade === 'rare' ? 16 : 9); i++) this.toss(all[i % all.length]!.what, new THREE.Vector3(some(-0.1, 0.1), 1.35, 0.9), new THREE.Vector3(some(-2.4, 2.4), some(2, 4.4), some(-1.6, 1)), { size: some(0.24, 0.42), dies: some(2.2, 4), mesh: made.grade === 'rare' && i % 2 ? coin() : undefined }); }

  /* What it does to a party, so it can be seen right away. */
  private does(made: Made) { this.act = { kind: made.does, much: made.grade === 'rare' ? 1 : 0.6, since: this.time, made }; this.flakes = 0; const { does: kind } = made; if (kind === 'hush') this.dimTo = 0.05; if (kind === 'frost' || kind === 'tide') this.dimTo = 0.85; if (kind === 'ember') { this.dimTo = 0.55; this.paint('#ff7a22', '#c23a12'); } if (kind === 'dare') this.dimTo = made.grade === 'rare' ? 0.35 : 0.12; if (kind === 'echo') void this.twins(made); if (kind === 'big') void this.rain(made); if (kind === 'luck') void this.riches(); }
  private async rain(made: Made) { for (let i = 0; i < 9 && this.act?.made === made; i++) { this.toss(made.parts[i % made.parts.length]!.what, new THREE.Vector3((i % 2 ? 1 : -1) * some(0.75, 1.9), 3.6, some(-0.7, 0.9)), new THREE.Vector3(some(-0.5, 0.5), -2, some(-0.2, 0.2)), { size: some(1.7, 2.4), dies: 6, bounce: 0.62 }); await this.wait(0.22); } }
  private async riches() { const act = this.act; for (let i = 0; i < 26 && this.act === act; i++) { this.toss(act!.made.parts[0]!.what, new THREE.Vector3(some(-1.8, 1.8), 3.3, some(-0.4, 1.3)), new THREE.Vector3(0, -1, 0), { size: 0.5, dies: 7, bounce: 0.5, mesh: coin() }); if (i % 2) sounds.clink(); await this.wait(0.07); } }
  private async twins(made: Made) { const act = this.act; for (const [i, x] of [-0.72, 0.72, -1.4, 1.4].entries()) { if (this.act !== act) return; const one = bottle(made); one.lid.visible = false; one.ink.inked.value = 1; one.wet.scale.y = 0.93; one.all.position.z = 0.9; this.shown.add(one.all); void this.run(0.55, (t) => { one.all.position.set(x * back(t), Math.sin(t * Math.PI) * 0.3, 0.9 - Math.abs(x) * 0.28 * t); one.all.rotation.y = (1 - t) * 4; }).then(() => sounds.land(0.5)); await this.wait(i % 2 ? 0.28 : 0.12); } }
  private goesWrong(curse: Curse) { const one = this.bottle!; this.curse = curse; if (curse === 'over') { this.rollTo = Math.PI; if (this.still) this.roll = Math.PI; } if (curse === 'tiny') void this.run(0.9, (t) => { one.all.scale.setScalar(1 - 0.72 * back(t)); }); if (curse === 'stares') { const look = (one.eyes = eyes(one.made.kind === 'sour' ? 0.26 : 0.235, one.juice)); look.all.position.y = one.high * 0.63; look.all.scale.setScalar(0.001); one.all.add(look.all); void this.run(0.6, (t) => look.all.scale.setScalar(Math.max(0.001, back(t)))); } }
  /** It goes with the others at the back, and the table is free again. */
  async keep() {
    const one = this.bottle; if (!one) return; this.step = 'none'; this.act = undefined; this.curse = undefined; this.rollTo = this.roll > 1.5 ? TAU : 0; this.dimTo = 1; this.air.visible = false; for (const body of [...this.bodies]) if (!body.drop) body.dies = Math.min(body.dies ?? 0, 0); for (const twin of [...this.shown.children]) void this.run(0.3, (t) => twin.scale.setScalar(1 - t * 0.999)).then(() => twin.removeFromParent());
    const i = this.keeps++, x = (i % 2 ? 1 : -1) * (1.2 + Math.floor(i / 2) % 4 * 0.52), { all } = one, from = all.position.clone(), size = all.scale.x, back_ = i % 16 > 7 ? -0.6 : 0; this.to('posters'); sounds.keep(); const turn = all.rotation.y; await this.run(0.9, (t) => { const e = ease(t); all.position.set(from.x + (x - from.x) * e, from.y * (1 - e) + Math.sin(t * Math.PI) * 0.7, from.z + (-1.75 + back_ - from.z) * e); all.rotation.y = turn * (1 - e); all.scale.setScalar(size + ((size < 0.5 ? 0.4 : 0.8) - size) * e); }); sounds.land(0.4); this.bottle = undefined; if (this.rollTo) { this.roll -= TAU; this.rollTo = 0; }
    // More than a few and the glass gets dear to draw, so the ones furthest out go.
    this.kept.attach(all); while (this.kept.children.length > 9) this.kept.children[0]!.removeFromParent();
    const { pot: { all: big, uniforms, inside } } = this; this.inside = []; this.heat = 0; this.oddTo = this.odd = 0; this.filled = 0; this.pours = false; this.tilt = this.tiltTo = 0; this.spin = 0; this.turns = this.turned = 0; uniforms.heat.value = 0; uniforms.foam.value = 0; inside.scale.setScalar(1); inside.position.y = level; inside.rotation.z = 0; this.colours = [new THREE.Color('#1d4d57'), new THREE.Color('#2f7078'), new THREE.Color('#5d9da0')]; this.glow.set('#7a4a24'); this.second.set('#33406e');
    big.visible = true; big.position.set(-4.6, 0, 0); this.bodies.filter(({ drop }) => drop).slice(0, -3).forEach((body) => { body.dies = 0; }); const laid = this.bodies.filter(({ drop, dies }) => drop && dies === undefined).map((body) => ({ body, x: body.mesh.position.x })); await this.run(0.7, (t) => { big.position.x = -4.6 * (1 - back(t)); for (const { body, x: at } of laid) body.mesh.position.x = at - (at < 0 ? -1 : 1) * ease(t) * 2.6; }); big.position.x = 0; for (const { body } of laid) { body.rests = false; body.v.set(0, 0, 0); }
  }

  /* Everything small. */
  private burst(from: THREE.Vector3, colour: THREE.ColorRepresentation, many: number, hard: number, size: number, up = false) { for (let i = 0; i < many; i++) { const a = some(0, TAU), wide = up ? some(0, 0.34) : some(0.15, 0.6), v = new THREE.Vector3(Math.cos(a) * wide, up ? some(0.55, 1.25) : some(0.5, 1.1), Math.sin(a) * wide).multiplyScalar(hard); this.bits.push({ p: from.clone(), v, c: new THREE.Color(colour).offsetHSL(some(-0.02, 0.02), 0, some(-0.06, 0.06)), size: size * some(0.45, 1.3), life: some(0.7, 1.5), age: 0, falls: 7.5 }); } if (this.bits.length > 520) this.bits.splice(0, this.bits.length - 520); }
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new THREE.Vector3(); private c = new THREE.Color(); private up = new THREE.Vector3(0, 1, 0);
  private fly(dt: number) {
    const { m, q, s } = this; this.bits = this.bits.filter((one) => (one.age += dt) < one.life);
    this.bits.forEach((one, i) => { one.v.y -= one.falls * dt; one.p.addScaledVector(one.v, dt); if (one.p.y < 0.004 && !one.splats) { one.splats = true; one.p.y = 0.004; one.v.set(0, 0, 0); one.falls = 0; one.life = one.age + some(0.5, 1.2); } const left = clamp((one.life - one.age) * 4) * one.size, speed = one.v.length(); if (one.splats) { q.identity(); s.set(left * 1.9, left * 0.25, left * 1.9); } else { q.setFromUnitVectors(this.up, speed > 0.01 ? one.v.clone().divideScalar(speed) : this.up); s.set(left, left * (1 + speed * 0.28), left); } this.dots.setMatrixAt(i, m.compose(one.p, q, s)); this.dots.setColorAt(i, one.c); }); this.dots.count = this.bits.length; this.dots.instanceMatrix.needsUpdate = true; this.dots.instanceColor!.needsUpdate = true;
    const { act } = this; if (!act) { this.air.visible = false; return; } const strong = act.made.grade === 'rare' && act.made.also, kinds = [act.kind, ...(strong ? [act.made.also!] : [])].filter((kind) => kind === 'ember' || kind === 'frost' || kind === 'tide' || kind === 'luck'), since = this.time - act.since, much = clamp(since / 1.5) * act.much;
    if (act.kind === 'dare') { const t = since, end = Math.exp(-t * 0.55) * 2.6; this.find.target.position.set(Math.sin(t * 2.6) * end, 0.3, 0.9 + Math.cos(t * 1.9) * end * 0.35); this.find.intensity = 210 * clamp(t * 2); }
    this.air.visible = kinds.length > 0; if (!kinds.length) return; this.flakes = Math.min(1, this.flakes + dt * 0.09 * (1 + act.much)); q.identity(); const { p } = { p: new THREE.Vector3() };
    this.seeds.forEach(([a, b, c, d], i) => {
      const kind = kinds[i % kinds.length]!, on = c < 0.3 + 0.7 * much ? 1 : 0, x = (a - 0.5) * 6.4, z = -1.4 + b * 3.6, { c: colour } = this;
      if (kind === 'ember') { const t = (this.time * (0.05 + d * 0.09) + c * 7) % 1; p.set(x + Math.sin(this.time * (0.5 + d) + i) * 0.16, t * 3.3, z); s.setScalar(0.012 * (0.5 + d) * Math.sin(t * Math.PI) * on); colour.set('#ff8a2a').lerp(this.warm, d).multiplyScalar(1 + 0.5 * Math.sin(this.time * 7 + i)); }
      else if (kind === 'frost') { if (i % 3 === 0) { p.set(x, 0.006, z); const size = 0.034 * (0.5 + d) * clamp(this.flakes * 6 - c * 3); s.set(size * 1.7, size * 0.45, size * 1.7); colour.set('#eef5ff').multiplyScalar(0.55); } else { const t = (this.time * (0.09 + d * 0.06) + c * 9) % 1; p.set(x + Math.sin(this.time * 0.7 + i) * 0.22, 3.5 * (1 - t), z); s.setScalar(0.017 * (0.5 + d) * on); colour.set('#eef5ff'); } }
      else if (kind === 'tide') { const t = (this.time * (0.75 + d * 0.35) + c * 5) % 1; p.set(x, 3.6 * (1 - t), z - 1.75); s.set(0.0045, 0.13 + d * 0.1, 0.0045).multiplyScalar(on); colour.set('#a9cfe4').multiplyScalar(0.6); }
      else { const t = (this.time * (0.07 + d * 0.07) + c * 7) % 1; p.set(x + Math.cos(this.time + i) * 0.1, 0.1 + t * 2.4, z); s.setScalar(0.014 * (0.4 + d) * Math.max(0, Math.sin(this.time * (3 + d * 4) + i)) * Math.sin(t * Math.PI) * on); colour.set('#ffd97a'); }
      this.air.setMatrixAt(i, m.compose(p, q, s)); this.air.setColorAt(i, colour);
    }); this.air.instanceMatrix.needsUpdate = true; if (this.air.instanceColor) this.air.instanceColor.needsUpdate = true;
  }
  private warm = new THREE.Color('#ffe3a0');
}
/** A poster with its name on it. */
async function printed({ id, name, tall }: Watch) {
  const picture = new Image(); picture.crossOrigin = 'anonymous'; picture.src = tall; await picture.decode(); const W = 720, H = 1080, { canvas, on } = canvasOf(W, H), next = chance(`poster ${id}`), face = ['Anton', 'Limelight', 'Yeseva One', 'Fraunces'][Math.floor(next() * 4)]!; on.drawImage(picture, 0, 0, W, H);
  const shade = on.createLinearGradient(0, H * 0.6, 0, H); shade.addColorStop(0, 'rgba(8,6,14,0)'); shade.addColorStop(1, 'rgba(8,6,14,0.82)'); on.fillStyle = shade; on.fillRect(0, H * 0.6, W, H * 0.4);
  const lines = name.toUpperCase().split(' '); on.font = `100px "${face}"`; const size = Math.min(132, 100 * W * 0.84 / Math.max(...lines.map((line) => on.measureText(line).width))); on.font = `${size}px "${face}"`; on.textAlign = 'center'; on.fillStyle = '#fbf4e6'; lines.forEach((line, i) => on.fillText(line, W / 2, H - 62 - (lines.length - 1 - i) * size * 1.02)); return canvas;
}
const css = (colour: THREE.Color) => `#${colour.getHexString()}`;
