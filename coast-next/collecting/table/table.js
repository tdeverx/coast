// The table everything lies on: one drawing for the packs, the cards and the sticker in your hand, so a pack on the shelf and the one you tear open are the same thing.
// It draws only while something moves.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makePack, pack as size } from './pack.js';
import { printCard, picture } from './print.js';
import { makeSticker } from './sticker.js';

const FOV = 26, AWAY = 11, TALL = 2 * AWAY * Math.tan((FOV * Math.PI) / 360);
const card = { w: 1.4, h: 1.96 };
/** In px: what the words and buttons take at the foot, with a sticker over them, and what stays free on top. */
/** Face down, and a little to the side, so it doesn't mirror the room behind you. */
const BACK = Math.PI + 0.2;
const FOOT = 168, STICKER = 300, TOP = 36;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const keys = ['x', 'y', 'z', 'rx', 'ry', 'rz', 's'];

/** One thing that goes wherever it is told, on a spring. */
class Thing {
  constructor(object, at = {}) {
    this.object = new THREE.Group(); this.object.add(object); this.inner = object;
    this.now = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, ...at }; this.goal = { ...this.now }; this.speed = Object.fromEntries(keys.map((key) => [key, 0]));
    this.stiff = 70; this.damp = 1; this.leans = 0; this.lean = { x: 0, y: 0 }; this.turn = 0; this.apply();
  }
  to(goal, stiff = 70, damp = 1) { Object.assign(this.goal, goal); this.stiff = stiff; this.damp = damp; }
  at(now) { Object.assign(this.now, now); Object.assign(this.goal, now); for (const key of Object.keys(now)) this.speed[key] = 0; this.apply(); }
  step(dt, pointer) {
    let moves = false; const c = 2 * Math.sqrt(this.stiff) * this.damp;
    for (const key of keys) { const off = this.goal[key] - this.now[key]; this.speed[key] += (off * this.stiff - this.speed[key] * c) * dt; this.now[key] += this.speed[key] * dt; if (Math.abs(off) > 0.0004 || Math.abs(this.speed[key]) > 0.002) moves = true; }
    // It leans after the pointer, as if held between two fingers.
    let lx = 0, ly = 0;
    if (this.leans && pointer) { const w = card.w * this.now.s, h = card.h * this.now.s, dx = (pointer.x - this.now.x) / w, dy = (pointer.y - this.now.y) / h; if (Math.abs(dx) < 1.1 && Math.abs(dy) < 0.9) { ly = clamp(dx, -0.6, 0.6) * this.leans; lx = -clamp(dy, -0.6, 0.6) * this.leans; } }
    const k = 1 - Math.exp(-dt * 9), ox = lx - this.lean.x, oy = ly + this.turn - this.lean.y; this.lean.x += ox * k; this.lean.y += oy * k; if (Math.abs(ox) + Math.abs(oy) > 0.0006) moves = true;
    this.apply(); return moves;
  }
  apply() { const { x, y, z, rx, ry, rz, s } = this.now, o = this.object; o.position.set(x, y, z); o.rotation.set(rx + this.lean.x, ry + this.lean.y, rz); o.scale.setScalar(s); }
}

export class Table {
  constructor() {
    const canvas = (this.canvas = document.createElement('canvas')); canvas.setAttribute('data-lg-ignore', ''); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;transition:opacity var(--motion)';
    const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }));
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60); this.camera.position.z = AWAY;
    const room = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(renderer); this.scene.environment = pmrem.fromScene(room, 0.035).texture; room.dispose(); pmrem.dispose(); this.scene.environmentIntensity = 0.68;
    this.key = new THREE.DirectionalLight(0xfff0dc, 2); this.key.position.set(-3, 4, 6); this.fill = new THREE.PointLight(0xffffff, 0, 14, 1.6); this.fill.position.set(0, 0, 3); this.scene.add(this.key, this.fill);
    this.things = new Set(); this.tweens = new Set(); this.prints = new Map(); this.pointer = undefined; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches; this.turnNumber = 0; this.w = this.h = 1; this.ends = undefined; this.stamp = 0;
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); this.glow.position.z = -9; this.glow.renderOrder = -10; this.scene.add(this.glow); this.light = { now: 0, goal: 0 };
  }

  /** Stands in this element from now on, and gives back what takes it out again. */
  on(host) {
    if (this.host && this.host !== host) this.clear();
    this.canvas.style.opacity = '1'; host.append(this.canvas); const end = new AbortController(), { signal } = end;
    const size = new ResizeObserver(() => this.fit(host)); size.observe(host); this.fit(host); this.host = host;
    const place = (event) => { const box = this.canvas.getBoundingClientRect(); this.pointer = { x: ((event.clientX - box.left) / box.width - 0.5) * this.wide, y: (0.5 - (event.clientY - box.top) / box.height) * TALL }; };
    addEventListener('pointermove', (event) => { place(event); this.moved?.(event); this.wake(); }, { signal });
    host.addEventListener('pointerdown', (event) => { place(event); this.down?.(event); this.wake(); }, { signal });
    addEventListener('pointerup', (event) => { this.up?.(event); this.wake(); }, { signal }); addEventListener('pointercancel', () => { this.up?.(); this.wake(); }, { signal });
    document.addEventListener('visibilitychange', () => this.wake(), { signal });
    return () => { end.abort(); size.disconnect(); if (this.host === host) { this.clear(); this.canvas.remove(); this.host = undefined; } };
  }
  fit(host) { const { clientWidth: w, clientHeight: h } = host; if (!w || !h) return; this.w = w; this.h = h; this.wide = (TALL * w) / h; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.glow.scale.set(this.wide * 2, TALL * 2, 1); this.laid?.(); this.wake(); }
  /** From px on the screen, counted from the top left of the table, to a place on it. */
  place(x, y) { return { x: (x / this.w - 0.5) * this.wide, y: (0.5 - y / this.h) * TALL }; }
  get px() { return TALL / this.h; }

  wake() { if (this.frame || !this.host) return; this.last = undefined; this.frame = requestAnimationFrame((now) => this.draw(now)); }
  draw(now) {
    this.frame = 0; if (!this.host || document.hidden) return;
    const dt = Math.min(0.033, this.last === undefined ? 0.016 : (now - this.last) / 1000); let moves = false;
    for (const tween of [...this.tweens]) { tween.t = Math.min(1, tween.t + (this.still ? 1 : (dt * 1000) / tween.ms)); tween.run(tween.ease(tween.t)); if (tween.t >= 1) { this.tweens.delete(tween); tween.done(); } moves = true; }
    for (let i = 0; i < 2; i++) for (const thing of this.things) { if (this.still) { Object.assign(thing.now, thing.goal); thing.apply(); } else if (thing.step(dt / 2, this.pointer)) moves = true; }
    const off = this.light.goal - this.light.now; if (Math.abs(off) > 0.002) { this.light.now += off * (1 - Math.exp(-dt * 4)); moves = true; } this.glow.material.opacity = this.light.now;
    if (this.pointer) this.key.position.set(-2.2 + this.pointer.x * 1.4, 3.4 + this.pointer.y * 1.2, 5.5);
    if (this.each?.(dt)) moves = true;
    this.renderer.render(this.scene, this.camera); this.last = now;
    if (moves) this.frame = requestAnimationFrame((next) => this.draw(next)); else this.last = undefined;
  }
  tween(ms, run, how = ease) { return new Promise((done) => { this.tweens.add({ t: 0, ms, run, ease: how, done }); this.wake(); }); }
  wait(ms) { return this.tween(ms, () => {}, (t) => t); }

  add(thing) { this.things.add(thing); this.scene.add(thing.object); this.wake(); return thing; }
  drop(thing) { if (!thing) return; this.things.delete(thing); this.scene.remove(thing.object); thing.gone?.(); }
  /** Everything off the table. What was going on hears nothing more. */
  clear() { this.turnNumber++; for (const tween of this.tweens) tween.done(); this.tweens.clear(); for (const thing of [...this.things]) this.drop(thing); this.light.goal = 0; this.fill.intensity = 0; this.moved = this.down = this.up = this.each = this.laid = undefined; if (this.flecks) { this.scene.remove(this.flecks.mesh); this.flecks = undefined; } this.canvas.style.cursor = ''; this.wake(); }

  /** The picture of a show far behind, out of focus. */
  async behind(url, much = 0.3) {
    const turn = this.turnNumber, image = await picture(url), g = document.createElement('canvas').getContext('2d'); g.canvas.width = 160; g.canvas.height = 90; g.filter = 'blur(9px)'; g.drawImage(image, -16, -9, 192, 108);
    if (turn !== this.turnNumber) return; this.glow.material.map?.dispose(); const map = new THREE.CanvasTexture(g.canvas); map.colorSpace = THREE.SRGBColorSpace; this.glow.material.map = map; this.glow.material.needsUpdate = true; this.light.goal = much; this.wake();
  }

  /** A card, printed once and kept while it may come back. */
  async print(one, show, finish) {
    const key = `${one.id} ${finish}`;
    if (!this.prints.has(key)) {
      this.prints.set(key, printCard(one, show, finish, () => this.wake()));
      if (this.prints.size > 14) { const [old, made] = this.prints.entries().next().value; const mesh = await made; if (!mesh.parent) { this.prints.delete(old); mesh.traverse((part) => { part.geometry?.dispose(); if (part.material) { part.material.map?.dispose(); part.material.dispose(); } }); } }
    }
    const made = await this.prints.get(key); return made;
  }
  /** The same card twice on one table shares its print. */
  async cardThing(one, show, finish, at) { const made = await this.print(one, show, finish), mesh = made.parent ? made.clone() : made, thing = new Thing(mesh, at); thing.card = one; thing.gone = () => mesh.removeFromParent(); return thing; }

  /* The shelf */
  /** Packs side by side, each over the element that names it. */
  async shelf(packs, onpick) {
    this.clear(); const turn = this.turnNumber; this.packs = packs; this.shelved = new Map();
    const lay = () => { const box = this.canvas.getBoundingClientRect(); for (const { id, slot } of this.packs) { const thing = this.shelved.get(id), el = slot(); if (!thing || !el || thing === this.opened) continue; const at = el.getBoundingClientRect(), { x, y } = this.place(at.left + at.width / 2 - box.left, at.top + at.height / 2 - box.top), s = Math.min((at.height * this.px) / size.h, (at.width * this.px) / size.w) * 0.94; thing.to({ x, y, s: thing.up ? s * 1.05 : s, z: thing.up ? 0.3 : 0 }, 110, 0.8); if (!thing.there) { thing.there = true; thing.at({ x, y: y - 0.5, s: s * 0.92, ry: -0.5, rx: 0 }); thing.to({ y, s, ry: 0 }, 60, 0.85); } } this.wake(); };
    this.laid = lay;
    const under = () => { if (!this.pointer) return; for (const [id, { now }] of this.shelved) if (Math.abs(this.pointer.x - now.x) < (size.w / 2) * now.s && Math.abs(this.pointer.y - now.y) < (size.h / 2) * now.s) return id; };
    let before; const point = () => { const id = under(); if (id === before) return; before = id; for (const [key, thing] of this.shelved) thing.up = key === id; this.canvas.style.cursor = id ? 'pointer' : ''; lay(); };
    this.moved = point; this.down = () => { const id = under(); if (id) onpick(id); };
    for (const one of packs) { const made = await this.packThing(one); if (turn !== this.turnNumber) return made.gone?.(); this.shelved.set(one.id, this.add(made)); lay(); }
  }
  async packThing(what) { const made = await makePack(what), thing = new Thing(made.group); thing.pack = made; thing.leans = 0.34; thing.gone = made.dispose; return thing; }

  /* Opening one */
  /** It comes to the middle and waits for a hand along its top. Ends when it is torn. `cards` lie in it already. */
  async open(id, what, prints) {
    const turn = ++this.turnNumber; this.laid = undefined; this.canvas.style.cursor = '';
    let thing = this.shelved?.get(id); for (const [key, other] of this.shelved ?? []) if (key !== id) { other.to({ y: -TALL, x: other.now.x * 1.3, rz: other.now.x > (thing?.now.x ?? 0) ? -0.4 : 0.4 }, 34); void this.wait(900).then(() => this.drop(other)); }
    this.shelved = new Map(); if (!thing) { thing = this.add(await this.packThing(what)); thing.at({ y: -TALL * 0.8, ry: 1.2, s: 0.9 }); }
    if (turn !== this.turnNumber) return; this.opened = thing; thing.leans = 0.42; void this.behind(what.wide, 0.26);
    const lie = () => { const s = clamp((this.free(FOOT) * 0.9) / size.h, 0.4, 1.6); thing.to({ x: 0, y: this.middle(), z: 0.4, s, rx: 0, ry: 0, rz: 0 }, 46, 0.85); }; this.laid = lie; lie();
    // Printing takes a moment, so it happens while the pack is still in front of it.
    this.stack = Promise.all(prints.map(({ card: one, show, finish }) => this.print(one, show, finish).then((mesh) => { void this.renderer.compileAsync(mesh, this.camera, this.scene); return mesh; })));
    let share = 0, goal = 0, held = false, torn; const done = new Promise((ok) => (torn = ok));
    this.pullAll = () => { goal = 1.02; this.wake(); };
    const along = () => clamp((this.pointer.x - thing.now.x) / (size.w * thing.now.s) + 0.5, 0, 1), near = () => this.pointer && this.pointer.y > thing.now.y + thing.now.s * (size.h / 2 - 0.85) && Math.abs(this.pointer.x - thing.now.x) < size.w * 0.72 * thing.now.s;
    this.down = () => { if (near()) { held = true; thing.leans = 0; } }; this.moved = () => { this.canvas.style.cursor = near() ? 'ew-resize' : ''; if (held && along() > goal) goal = Math.min(along(), goal + 0.22); }; this.up = () => { if (held && goal > 0.8) goal = 1.02; held = false; };
    this.each = (dt) => { const off = goal - share; if (off <= 0) return false; const before = share; share = Math.min(share + Math.min(off * (1 - Math.exp(-dt * 13)) + dt * 0.05, dt * 2.6), 1); thing.pack.tear(share); this.fleck(thing, share, share - before); if (share >= 0.97 && goal >= 0.97) { thing.pack.tear(1); this.each = this.moved = this.down = this.up = undefined; this.canvas.style.cursor = ''; torn(); } return true; };
    this.still && this.pullAll(); await done; if (turn !== this.turnNumber) return;
    const { pack } = thing, strip = new THREE.Group(), from = thing.now; strip.add(pack.strip); const loose = this.add(new Thing(strip, { ...from })); loose.to({ x: from.x + 1.2, y: from.y - TALL, z: 1.8, rx: 2.4, rz: -1.9, ry: 1.4 }, 9, 0.8); void this.wait(1500).then(() => this.drop(loose));
    this.fall(); return true;
  }
  /** What was in it comes out, face down, and the pouch goes. */
  async out(list) {
    const turn = this.turnNumber, thing = this.opened; await this.stack; if (turn !== this.turnNumber) return;
    const s = this.big; this.row = []; for (const [i, one] of list.entries()) { const made = await this.cardThing(one.card, one.show, one.finish, { ...thing.now, ry: Math.PI, z: 0.4 - i * 0.02, s: thing.now.s * 0.98, y: thing.now.y - 0.12 }); if (turn !== this.turnNumber) return; made.what = one; this.row.push(this.add(made)); }
    this.laid = undefined; thing.leans = 0; thing.to({ y: thing.now.y + 0.05, s: thing.now.s }, 60); await this.wait(120);
    for (const [i, one] of this.row.entries()) one.to({ y: 0.95, z: 0.4 - i * 0.03 }, 40, 0.9); thing.to({ y: -TALL * 1.1, rx: -0.5, z: 1.4 }, 15, 1); await this.wait(620); if (turn !== this.turnNumber) return;
    this.drop(thing); this.opened = undefined; for (const [i, one] of this.row.entries()) one.to({ x: 0.02 * i, y: this.middle() - 0.012 * i, z: 0.3 - i * 0.05, s, ry: BACK, rz: i ? (i % 2 ? 1 : -1) * 0.025 * i : 0 }, 60, 0.8); this.laid = () => this.settle(); this.shown = 0; this.all = false; await this.wait(420);
  }
  get big() { return clamp((this.free(FOOT) * 0.9) / card.h, 0.5, 1.9); }
  /** What the words at the foot leave free, how high that is and where its middle is. */
  free(foot) { return TALL * Math.max(0.35, (this.h - foot - TOP) / this.h); }
  middle(foot = FOOT) { return ((foot - TOP) / 2) * this.px; }
  /** Where the ones that were turned over lie, and the pile. */
  settle() {
    const many = this.row.length, done = this.all;
    for (const [i, one] of this.row.entries()) { if (done) { const g = Math.min(card.w * this.big * 0.84, (this.wide * 0.86) / many), size = Math.min((this.free(STICKER) * 0.86) / card.h, (g * 0.90) / card.w); one.leans = 0.5; one.to({ ry: one.what.hidden ? BACK : 0, x: (i - (many - 1) / 2) * g, y: this.middle(STICKER), z: 0, s: size, rz: 0, rx: 0 }, 55, 0.85); } else if (i < this.shown - 1) { one.leans = 0; const small = this.big * 0.46, out = Math.min(this.wide * 0.36, card.w * this.big + 0.9); one.to({ x: -out + (i - (this.shown - 2) / 2) * small * Math.min(0.62, 1.4 / this.shown), y: this.middle() - Math.abs(i - (this.shown - 2) / 2) * 0.08, z: i * 0.05, s: small, rz: ((this.shown - 2) / 2 - i) * 0.14 }, 55, 0.85); } }
  }
  /** The next one turns over, and the one before makes room. A rare one takes its time. One from an episode you haven't seen shows only its back. */
  async next() {
    const turn = this.turnNumber, i = this.shown, one = this.row[i]; if (!one) { this.all = true; this.shown = this.row.length; this.settle(); this.wake(); return; }
    this.shown = i + 1; this.settle(); const { rarity, hidden, finish } = one.what, dear = hidden ? 0 : rarity === 'legendary' ? 2 : rarity === 'rare' || finish === 'holographic' || finish === 'prismatic' ? 1 : 0;
    one.leans = 0; one.to({ x: 0, y: this.middle(), z: 1.1, rz: 0, s: this.big * 0.92 }, 70, 0.8); this.wake();
    if (hidden) { one.to({ ry: BACK }, 60); await this.tween(520, (t) => { one.now.rz = Math.sin(t * Math.PI * 4) * 0.03 * (1 - t); }); if (turn === this.turnNumber) one.leans = 0.4; return; }
    if (dear) { this.light.goal = 0.10; await this.tween(dear > 1 ? 900 : 480, (t) => { one.now.ry = Math.PI + Math.sin(t * Math.PI * (dear > 1 ? 7 : 4)) * 0.07 * t; one.goal.ry = Math.PI; }, (t) => t); if (turn !== this.turnNumber) return; void this.behind(one.card.wide, dear > 1 ? 0.5 : 0.34); }
    one.to({ ry: dear > 1 ? -2 * Math.PI : 0, z: dear ? 1.5 : 1.1 }, dear > 1 ? 13 : dear ? 26 : 48, dear > 1 ? 0.95 : 0.82); if (dear) void this.flash(dear); await this.wait(dear > 1 ? 1500 : dear ? 700 : 420); if (turn !== this.turnNumber) return; if (dear > 1) { one.now.ry += 2 * Math.PI; one.goal.ry = 0; } one.leans = 0.62; one.to({ z: 1.1 }, 40);
  }
  /** Light runs over it once. */
  flash(much) { return this.tween(1100, (t) => { this.fill.position.set(-3.4 + 6.8 * t, 1.8 - 1.8 * t, 3.2); this.fill.intensity = Math.sin(t * Math.PI) * 26 * much; }, (t) => t); }

  /* Bits of foil that come off along the tear */
  fleck(thing, share, by) {
    if (this.still) return; if (!this.flecks) { const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 0.016), new THREE.MeshStandardMaterial({ color: 0xe8ecf4, metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide }), 90); mesh.count = 0; mesh.frustumCulled = false; this.flecks = { mesh, all: [] }; this.scene.add(mesh); }
    const many = Math.min(4, Math.round(by * 90 + Math.random() * 0.6)), { now } = thing;
    for (let i = 0; i < many && this.flecks.all.length < 90; i++) this.flecks.all.push({ p: [now.x + (share - 0.5) * size.w * now.s, now.y + (size.h / 2 - size.tear) * now.s, now.z + 0.15], v: [(Math.random() - 0.3) * 1.5, 0.6 + Math.random() * 1.7, 0.4 + Math.random() * 1.6], a: [Math.random() * 6, Math.random() * 6], w: [Math.random() * 14 - 7, Math.random() * 14 - 7] });
    this.drift(0.016);
  }
  drift(dt) { const { mesh, all } = this.flecks, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(); let alive = false; for (const [i, f] of all.entries()) { f.v[1] -= 3.6 * dt; for (let k = 0; k < 3; k++) { f.v[k] *= 1 - 0.7 * dt; f.p[k] += f.v[k] * dt; } f.a[0] += f.w[0] * dt; f.a[1] += f.w[1] * dt; if (f.p[1] > -TALL) alive = true; mesh.setMatrixAt(i, m.compose(p.fromArray(f.p), q.setFromEuler(e.set(f.a[0], f.a[1], 0)), one)); } mesh.count = all.length; mesh.instanceMatrix.needsUpdate = true; return alive; }
  fall() { if (!this.flecks) return; this.each = (dt) => { if (!this.flecks) return false; const on = this.drift(dt); if (!on) { this.scene.remove(this.flecks.mesh); this.flecks = undefined; this.each = undefined; } return on; }; this.wake(); }

  /* One card in the hand */
  /** It can be turned round by hand. One that stays face down only shows its back. */
  async show(what, from) {
    this.clear(); const turn = this.turnNumber; void this.behind(what.card.wide, what.hidden ? 0.05 : 0.26); const thing = await this.cardThing(what.card, what.show, what.finish, { y: -TALL * 0.7, ry: Math.PI + (what.hidden ? 0 : 0), rz: 0.1, s: this.big * 0.8 }); if (turn !== this.turnNumber) return;
    this.add(thing); thing.leans = 0.55; const lie = () => thing.to({ x: 0, y: this.middle(), z: 0, rz: 0, s: this.big }, 44, 0.85); this.laid = lie; lie(); thing.to({ ry: what.hidden ? BACK : 0 }, 30, 0.9); this.hand(thing, what.hidden); this.shownCard = thing; this.wake(); await this.wait(700);
  }
  /** Drag to turn it, let go and it comes to rest on the side you left it. */
  hand(thing, hidden) {
    let from; const limit = hidden ? 0.9 : Infinity; this.canvas.style.cursor = 'grab';
    this.down = (event) => { from = { x: event.clientX, ry: thing.goal.ry }; thing.leans = 0; this.canvas.style.cursor = 'grabbing'; };
    this.moved = (event) => { if (!from) return; const by = clamp((event.clientX - from.x) * 0.0095, -limit, limit); thing.to({ ry: from.ry + by }, 260, 0.9); };
    this.up = () => { if (!from) return; from = undefined; thing.leans = 0.55; this.canvas.style.cursor = 'grab'; thing.to({ ry: hidden ? BACK : Math.round(thing.goal.ry / Math.PI) * Math.PI }, 46, 0.72); };
  }
  /** You have seen the episode, so it may turn over. */
  async reveal() { const thing = this.shownCard; if (!thing) return; thing.leans = 0; await this.wait(350); thing.to({ ry: 0, z: 0.8 }, 20, 0.85); void this.flash(1); void this.behind(thing.card.wide, 0.3); await this.wait(900); thing.to({ z: 0 }, 40); thing.leans = 0.55; this.hand(thing, false); }

  /** Two the same come together, turn as one, and are the better one when they face you again. */
  async fuse(what, finish) {
    this.clear(); const turn = this.turnNumber; void this.behind(what.card.wide, 0.16); const x = Math.min(1.25, this.wide * 0.22), s = this.big * 0.86; const [a, b] = [await this.cardThing(what.card, what.show, what.finish, { x: -this.wide, ry: -0.6, s }), undefined]; if (turn !== this.turnNumber) return; this.add(a);
    const two = await this.cardThing(what.card, what.show, what.finish, { x: this.wide, ry: 0.6, s }), better = await this.cardThing(what.card, what.show, finish, { s, y: this.middle() }); if (turn !== this.turnNumber) return; this.add(two); void b;
    a.to({ x: -x * 1.05, y: this.middle(), ry: 0.22 }, 42, 0.85); two.to({ x: x * 1.05, y: this.middle(), ry: -0.22 }, 42, 0.85); await this.wait(900); if (turn !== this.turnNumber) return;
    a.to({ x: -0.03, ry: 0, z: 0.5 }, 60, 1); two.to({ x: 0.03, ry: 0, z: 0.47 }, 60, 1); await this.wait(430); if (turn !== this.turnNumber) return; this.drop(two); a.at({ x: 0, y: this.middle(), z: 0.5, ry: 0 });
    let swapped = false; this.light.goal = 0.05; const from = a.now.s;
    await this.tween(1500, (t) => { const ry = t * Math.PI * 4, thing = swapped ? better : a; if (!swapped && t > 0.5 - 0.125 && Math.cos(ry) < 0.0) { swapped = true; this.add(better); this.drop(a); void this.flash(1.6); void this.behind(what.card.wide, 0.34); } (swapped ? better : thing).at({ x: 0, y: this.middle(), z: 0.5 + Math.sin(t * Math.PI) * 0.9, ry, s: from * (1 + 0.21 * t) }); }, (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2));
    if (turn !== this.turnNumber) return; better.at({ ry: 0 }); better.leans = 0.62; const lie = () => better.to({ x: 0, y: this.middle(), z: 0, s: this.big }, 44, 0.8); this.laid = lie; lie(); this.shownCard = better; this.hand(better, false); this.wake(); await this.wait(300);
  }

  /** Yours goes over, theirs comes back, one past the other. */
  async trade(mine, theirs) {
    this.clear(); const turn = this.turnNumber; void this.behind(theirs.card.wide, theirs.hidden ? 0.06 : 0.2); const s = this.big * 0.86, x = Math.min(1.5, this.wide * 0.24), face = theirs.hidden ? BACK : 0;
    const a = await this.cardThing(mine.card, mine.show, mine.finish, { x: -this.wide, s, ry: -0.5 }), b = await this.cardThing(theirs.card, theirs.show, theirs.finish, { x: this.wide, s, ry: face + 0.5 }); if (turn !== this.turnNumber) return; this.add(a); this.add(b);
    a.to({ x: -x, y: this.middle(), ry: this.middle() }, 42, 0.85); b.to({ x, y: this.middle(), ry: face - 0.2 }, 42, 0.85); await this.wait(1000); if (turn !== this.turnNumber) return;
    await this.tween(1250, (t) => { const up = Math.sin(t * Math.PI); a.at({ x: -x + 2 * x * t, z: 1.3 * up, y: this.middle() + 0.18 * up, ry: 0.2 - 0.4 * t + 0.5 * up }); b.at({ x: x - 2 * x * t, z: -0.9 * up, y: this.middle() - 0.18 * up, ry: face - 0.2 + 0.4 * t - 0.5 * up }); }); if (turn !== this.turnNumber) return;
    a.to({ x: this.wide, ry: 1.2, y: 0.6 }, 16); void this.wait(900).then(() => this.drop(a)); const lie = () => b.to({ x: 0, y: this.middle(), z: 0, ry: face, s: this.big }, 34, 0.85); this.laid = lie; await this.wait(260); if (turn !== this.turnNumber) return; lie(); if (!theirs.hidden) void this.flash(0.8); b.leans = 0.6; this.shownCard = b; this.hand(b, theirs.hidden); await this.wait(700);
  }

  /* A sticker */
  /** It is on the hand until `press` sticks it down. `wide` is its size in px. */
  async hold(url, wide, at) {
    this.clear(); const turn = this.turnNumber, made = await makeSticker(url); if (turn !== this.turnNumber) return made.dispose();
    const thing = new Thing(made.group, { ...(at ? this.place(at.x, at.y) : this.pointer ?? { x: 0, y: 0 }), z: 0.35, s: wide * this.px * 0.7 }); thing.gone = made.dispose; made.set(1, 1); this.held = { thing, made, wide, rz: (Math.random() - 0.5) * 0.35 }; this.add(thing); let px = thing.now.x;
    const follow = () => { const { held } = this; if (!held || held.down) return; const p = this.pointer ?? thing.now, by = clamp((p.x - px) * 1.6, -0.35, 0.35); px += (p.x - px) * 0.25; thing.to({ x: p.x, y: p.y, z: 0.35, s: wide * this.px * 1.04, rz: held.rz - by, ry: by * 0.5, rx: -0.10 }, 190, 0.8); }; follow(); this.moved = follow; this.canvas.style.cursor = 'none';
  }
  turnHeld(by) { if (!this.held || this.held.down) return; this.held.rz += by; this.held.thing.to({ rz: this.held.rz }, 190, 0.8); this.wake(); }
  /** Presses it down from one side to the other, and says where it is now, in px from the top left. */
  async press() {
    const { held } = this; if (!held || held.down) return; held.down = true; const { thing, made } = held, p = this.pointer ?? thing.now, x = p.x, y = p.y; thing.to({ x, y, z: 0, rx: 0, ry: 0, rz: held.rz, s: held.wide * this.px }, 230, 1);
    await this.tween(430, (t) => made.set(1 - t, 1 - t * t)); await this.wait(120); thing.at({ x, y, z: 0, rx: 0, ry: 0, rz: held.rz, s: held.wide * this.px }); return { x: (x / this.wide + 0.5) * this.w, y: (0.5 - y / TALL) * this.h, turn: -held.rz };
  }
  let() { if (this.held) this.drop(this.held.thing); this.held = undefined; this.moved = undefined; this.canvas.style.cursor = ''; this.wake(); }
}
