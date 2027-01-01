// The hands-on part: a wall, the sheets, and whatever is being pulled, held, thrown or pressed down. In px, from the middle of the screen, y up. It draws only while something moves.
import * as THREE from 'three';
import { sound } from './sound.js';
import { drawSheet, makeVinyl, makeWall } from './vinyl.js';

/** `BATCH`: how many are fetched and pressed at a time. `AT_HAND`: how many pictures stay in memory afterwards. `GRID`: how finely an outline is known. */
const FOV = 26, HELD = 90, PI = Math.PI, BATCH = 16, AT_HAND = 64;
export const GRID = 64;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const turned = (x, y, by) => ({ x: x * Math.cos(by) - y * Math.sin(by), y: x * Math.sin(by) + y * Math.cos(by) });
const still = matchMedia('(prefers-reduced-motion: reduce)');
/** One number on a spring. */
const spring = (at, stiff, damp) => ({ at, to: at, speed: 0, step(dt) { this.speed += ((this.to - this.at) * stiff - this.speed * 2 * Math.sqrt(stiff) * damp) * dt; this.at += this.speed * dt; return Math.abs(this.to - this.at) + Math.abs(this.speed) * 0.05; } });

export class Stickers {
  /** @param first the two sheets to begin with. more: the next one, once a sheet is empty. art: the picture of a sticker. tint: the three colours its foil can have. told: hears about what is stuck, whether one is in the hand, and whose sheet is in front */
  constructor({ first, more, art, tint, stuck, told }) {
    this.first = first; this.more = more; this.art = art; this.tint = tint; this.stuck = stuck.map((one) => ({ ...one })); this.told = told; this.maps = new Map(); this.finish = (own) => own; this.change = (id) => id; this.night = spring(0, 60, 1); this.veil = spring(1, 500, 1);
    this.live = []; this.packs = []; this.pointer = { x: 0, y: 0, vx: 0, vy: 0, down: false }; this.kick = { x: spring(0, 900, 0.32), y: spring(0, 900, 0.32) };
  }
  on(host) {
    this.host = host; host.stickers = this; const off = new AbortController(), signal = off.signal;
    const renderer = this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' }); renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const canvas = renderer.domElement; Object.assign(canvas.style, { position: 'absolute', inset: '0', display: 'block', touchAction: 'none' }); host.append(canvas); this.canvas = canvas;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(FOV, 1, 50, 6000); this.shared = { lamp: { value: new THREE.Vector2() }, eye: { value: 1000 }, dark: { value: 0 } };
    this.wall = makeWall(this.shared); this.scene.add(this.wall.mesh);
    const read = (event) => { const box = host.getBoundingClientRect(); return { x: event.clientX - box.left - box.width / 2, y: box.height / 2 - (event.clientY - box.top) }; };
    canvas.addEventListener('pointerdown', (event) => { if (event.button) return; sound.wake(); this.move(read(event), event); try { canvas.setPointerCapture(event.pointerId); } catch { /* gone already */ } this.touch = event.pointerType === 'touch'; this.press(); }, { signal });
    canvas.addEventListener('pointermove', (event) => this.move(read(event), event), { signal });
    canvas.addEventListener('pointerup', (event) => { this.move(read(event), event); this.release(); }, { signal });
    canvas.addEventListener('pointercancel', () => this.release(), { signal });
    canvas.addEventListener('wheel', (event) => { const one = this.inHand; if (!one) return; event.preventDefault(); one.rest += clamp(event.deltaY, -40, 40) * 0.006; this.wake(); }, { signal, passive: false });
    addEventListener('keydown', (event) => { if (event.key !== 'Escape' || !this.inHand) return; const one = this.inHand; if (one.sheet) this.putBack(one); else { this.drop(one); one.moved(false); this.say(); this.place(); this.wake(); } }, { signal });
    canvas.addEventListener('webglcontextrestored', () => { this.resize(); }, { signal });
    const watch = new ResizeObserver(() => this.resize()); watch.observe(host);
    void this.load().then(() => { if (!signal.aborted) { this.ready = true; this.resize(); } });
    return () => { off.abort(); watch.disconnect(); cancelAnimationFrame(this.frame); clearTimeout(this.later); renderer.dispose(); canvas.remove(); this.ready = false; };
  }
  async load() { await Promise.all([this.need(this.first.flatMap((sheet) => sheet.ones)), document.fonts?.load('800 14px Inter')]); }
  /** Has the pictures of these at hand. */
  async need(ones) {
    await Promise.all([...new Map(ones.map((one) => [one.id, one])).values()].filter(({ id }) => !this.maps.get(id)?.map).map(async ({ id }) => {
      const image = await this.art(id).catch(() => undefined); if (!image) return;
      const map = new THREE.Texture(image); map.premultiplyAlpha = true; map.colorSpace = THREE.NoColorSpace; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.anisotropy = 8; map.needsUpdate = true;
      const known = this.maps.get(id); if (known) { Object.assign(known, { map, image }); return; }
      // How far it goes in every direction, so a pull starts at its real edge.
      const small = document.createElement('canvas'), n = GRID; small.width = small.height = n; const g = small.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, n, n); const data = g.getImageData(0, 0, n, n).data, full = Uint8Array.from({ length: n * n }, (_, i) => (data[i * 4 + 3] > 128 ? 1 : 0)); let spots;
      this.maps.set(id, { map, image, full, get spots() { if (!spots) { spots = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (full[y * n + x]) spots.push([(x + 0.5) / n - 0.5, 0.5 - (y + 0.5) / n]); } return spots; }, solid: (x, y) => { const i = Math.floor((x + 0.5) * n), j = Math.floor((0.5 - y) * n); return i >= 0 && j >= 0 && i < n && j < n && !!full[j * n + i]; } });
    }));
  }
  /** Once one is pressed into the wall its picture isn't needed, so a hero with thousands takes no more memory than one with a few. Its outline stays known. */
  spare() {
    const held = [...this.maps].filter(([, { map }]) => map); if (held.length <= AT_HAND) return; const used = new Set(this.live.map(({ id }) => id)); for (const pack of this.packs) for (const { id } of pack.sheet.ones) used.add(id);
    for (const [id, one] of held) if (!used.has(id)) { one.map.dispose(); one.image.width = one.image.height = 0; one.map = one.image = undefined; }
  }
  resize() {
    if (!this.ready) return; const w = this.w = this.host.clientWidth, h = this.h = this.host.clientHeight, by = this.by = Math.min(devicePixelRatio, 2); if (!w || !h) return;
    this.renderer.setPixelRatio(by); this.renderer.setSize(w, h); const away = h / 2 / Math.tan((FOV * PI) / 360); this.camera.aspect = w / h; this.camera.position.z = away; this.camera.far = away + 500; this.camera.updateProjectionMatrix(); this.shared.eye.value = away;
    this.tall = w < 760; this.cols = this.tall ? 4 : 2; const rows = 8 / this.cols, pad = this.tall ? 8 : 16, head = this.head = 32;
    this.size = Math.round(this.tall ? (w - 32 - 2 * pad) / 4 : Math.min((h - 144 - 2 * pad - head) / rows, 190)); this.pad = pad;
    // Whatever was in the air goes back to where it came from.
    for (const one of [...this.live]) if (one.on !== 'sheet') { if (one.final || one.on === 'land' || one.on === 'stuck') this.keep(one); else { this.drop(one); if (one.sheet) one.sheet.left.add(one.slot); else one.moved?.(false); } }
    const left = this.packs.map(({ sheet, left }) => ({ sheet, left })); for (const pack of this.packs) this.dropPack(pack);
    this.packs = []; this.wall.resize(w, h, by); void this.bake();
    this.building = (async () => { const turn = this.turn = (this.turn ?? 0) + 1; for (const one of left.length ? left : this.first.map((sheet) => ({ sheet }))) { const pack = await this.addPack(one.sheet, one.left); if (turn !== this.turn) { this.dropPack(pack); return; } this.packs.push(pack); } this.place(true); this.say(); this.wake(); })();
  }

  /* The wall */
  /** Presses everything that is stuck into it, a few at a time and in the order they were stuck. One that lands meanwhile waits for its turn. */
  async bake() {
    const run = this.run = (this.run ?? 0) + 1; this.pressing = true; this.wall.clear(this.renderer);
    for (let i = 0; i < this.stuck.length; i += BATCH) { const some = this.stuck.slice(i, i + BATCH); await this.need(some); if (run !== this.run || !this.ready) return; for (const one of some) if (!one.off) this.stamp(one); this.spare(); this.wake(); }
    this.pressing = false; this.wake();
  }
  /** Presses only what lies round one of them again, so picking at one costs the same on a full wall. */
  async bakeRound(one) {
    const x = one.x * this.w, y = one.y * this.h, near = this.stuck.filter((other) => !other.off && Math.hypot(other.x * this.w - x, other.y * this.h - y) < this.size * 2); await this.need(near);
    this.wall.within(x, y, this.size * 1.5); this.wall.clear(this.renderer); for (const other of near) if (!other.off) this.stamp(other); this.wall.within(); this.spare(); this.wake();
  }
  stamp({ id, finish, x, y, turn }) { const map = this.maps.get(id)?.map; if (map) this.wall.stamp(this.renderer, map, finish, this.size, x * this.w, y * this.h, turn, this.tint(id)); }
  /** Another hero, with what is stuck on that one. */
  async show(stuck) {
    if (!this.ready) { this.stuck = stuck.map((one) => ({ ...one })); return; }
    for (const one of [...this.live]) if (one.final || one.on === 'stuck' || one.on === 'land') this.keep(one); else if (one.on !== 'sheet' && !one.sheet) this.drop(one);
    const go = this.going = (this.going ?? 0) + 1; this.veil.to = 0; this.wake(); await new Promise((done) => { setTimeout(done, 160); }); if (go !== this.going) return;
    this.stuck = stuck.map((one) => ({ ...one })); await this.bake(); if (go !== this.going) return; this.veil.to = 1; this.say(); this.wake();
  }
  /** One that is stuck on another hero hangs on the hand, until it is stuck on this one. It can't go back to a sheet. */
  async lift({ id, finish, turn }, landed) {
    await this.need([{ id }]); if (!this.maps.get(id)?.map || this.inHand || this.pulling) return; const one = this.make(id, finish), p = this.pointer, u = one.vinyl.uniforms; if (this.touch) Object.assign(p, { x: 0, y: this.h * 0.12 });
    Object.assign(one, { on: 'hand', moved: landed, d: { x: 0, y: 1 }, pin: { x: 0, y: this.size * 0.3 }, x: p.x, y: p.y + 40, vx: 0, vy: 0, high: HELD, turn, rest: clamp(turn, -0.3, 0.3), spin: 0, flip: spring(0, 190, 0.42), curl: spring(0.2, 120, 0.3), sx: 0, sy: 0, lx: 0, ly: 0, wave: 0, clock: 0 }); one.curl.to = 0.85;
    u.mode.value = 1; u.way.value.set(0, 1); u.pin.value.set(0, one.pin.y); u.pressed.value = -1; u.under.value = 7.5; one.vinyl.layer(10); this.scene.add(one.vinyl.group); this.inHand = one; this.say(); this.place(); this.wake();
  }
  /** It is part of the wall from now on. */
  keep(one) { if (one.entry) { delete one.entry.off; if (!this.pressing) this.stamp(one.entry); } this.drop(one); this.wake(); }
  drop(one) { this.live = this.live.filter((other) => other !== one); one.vinyl.group.removeFromParent(); one.vinyl.dispose(); if (this.inHand === one) this.inHand = undefined; if (this.pulling === one) this.pulling = undefined; }
  clear() { for (const one of [...this.live]) if (one.on === 'stuck' || one.on === 'land' || one.final) this.drop(one); this.stuck = []; void this.bake(); this.say(); }
  say() { this.told({ stuck: this.stuck.map(({ id, finish, x, y, turn }) => ({ id, finish, x, y, turn })), hand: !!this.inHand, front: this.packs[0]?.sheet.at }); }

  /* The sheets */
  async addPack(sheet, left = new Set(sheet.ones.keys())) {
    sheet = { ...sheet, ones: sheet.ones.map((one) => ({ ...one, id: this.change(one.id) })) };
    await this.need(sheet.ones);
    const { size, pad, cols } = this, wide = cols * size + 2 * pad, high = Math.ceil(sheet.ones.length / cols) * size + 2 * pad + this.head, group = new THREE.Group();
    const paper = await drawSheet(sheet.ones.map(({ id }) => this.maps.get(id).image), wide, high, pad, size, cols, this.by, this.head, [sheet.name, sheet.line], this.shared); group.add(paper.mesh); this.scene.add(group);
    const pack = { sheet, left, group, paper, wide, high, x: spring(0, 130, 0.8), y: spring(0, 130, 0.8), turn: spring(0, 130, 0.7), rx: spring(0, 260, 0.35), ry: spring(0, 260, 0.35), ones: [] };
    for (const slot of left) pack.ones.push(this.lay(pack, slot));
    return pack;
  }
  lay(pack, slot) {
    const what = pack.sheet.ones[slot], home = { x: -pack.wide / 2 + this.pad + ((slot % this.cols) + 0.5) * this.size, y: pack.high / 2 - this.pad - this.head - (Math.floor(slot / this.cols) + 0.5) * this.size };
    const one = this.make(what.id, this.finish(what.finish)); Object.assign(one, { sheet: pack, slot, home, on: 'sheet', peek: spring(0, 260, 0.6) }); pack.group.add(one.vinyl.group); one.vinyl.group.position.set(home.x, home.y, 0.8); return one;
  }
  make(id, finish) { const vinyl = makeVinyl(this.maps.get(id).map, finish, this.size, this.shared, this.tint(id)), one = { id, finish, vinyl, on: 'sheet', long: 0, bubbles: [] }; this.live.push(one); return one; }
  dropPack(pack) { for (const one of this.live.filter((one) => one.sheet === pack && one.on === 'sheet')) this.drop(one); pack.group.removeFromParent(); pack.paper.dispose(); }
  /** Where they lie. The front one makes room while something is in the hand. */
  place(now) {
    this.packs.forEach((pack, i) => {
      const { w, h } = this, aside = this.inHand && !this.inHand.over; let x, y, turn;
      if (this.tall) { x = i * 6; y = -h / 2 + pack.high / 2 + 20 + i * 12 - (aside ? pack.high * 0.72 : 0); turn = i ? 0.05 : -0.012; }
      else { x = w / 2 - pack.wide / 2 - 40 - i * 14 + (aside ? pack.wide * 0.74 : 0); y = -i * 4; turn = i ? 0.075 : -0.028; }
      if (now && !pack.placed) { pack.placed = true; pack.x.at = this.tall ? x : w / 2 + pack.wide; pack.y.at = this.tall ? -h / 2 - pack.high : y; pack.turn.at = turn - 0.3; }
      pack.x.to = x; pack.y.to = y; pack.turn.to = turn; const base = i ? 1 : 6; pack.group.position.z = base; pack.paper.mesh.renderOrder = i ? 1 : 3;
      for (const one of this.live) if (one.sheet === pack && one.on === 'sheet') { one.vinyl.layer(i ? 2 : 4); one.vinyl.uniforms.under.value = base + 1.2; }
    });
  }
  /** The other sheet comes to the front. */
  swap() { if (this.packs.length < 2 || this.inHand || this.pulling) return; const [first, second] = this.packs; this.packs = [second, first]; first.x.speed += this.tall ? 0 : -900; first.y.speed += this.tall ? 700 : 0; sound.slide(); this.place(); this.say(); this.wake(); }
  /** An empty sheet leaves, and a full one comes in under the other. */
  async next() { const pack = this.packs[0]; if (!pack || pack.left.size || pack.leaving) return; pack.leaving = true; this.packs = this.packs.slice(1); this.gone = pack; pack.x.to = this.tall ? 0 : this.w / 2 + pack.wide * 1.2; pack.y.to = this.tall ? -this.h : pack.y.to; pack.turn.to = 0.5; sound.slide(); this.place(); this.wake(); const full = await this.addPack(this.more()); this.packs.push(full); this.place(true); this.say(); this.wake(); }

  /** Lays another sheet on top. The one at the back makes room for it. */
  async bring(sheet) {
    if (!this.ready || this.inHand || this.pulling || this.packs.length < 2 || this.bringing) return; this.bringing = true; const turn = this.turn;
    const pack = await this.addPack(sheet); this.bringing = false; if (turn !== this.turn) return this.dropPack(pack); const [first, second] = this.packs; if (this.gone) this.dropPack(this.gone); this.gone = second; second.x.to = this.tall ? 0 : this.w / 2 + second.wide * 1.2; second.y.to = this.tall ? -this.h : second.y.to; second.turn.to = 0.5; this.packs = [pack, first]; sound.slide(); this.place(true); this.say(); this.wake();
  }
  /** What everything still on a sheet is printed on, made from what each has of its own. */
  print(finish) { this.finish = finish; for (const one of this.live) if (one.sheet && one.on === 'sheet') { one.finish = finish(one.sheet.sheet.ones[one.slot].finish); one.vinyl.dress(one.finish); } if (this.ready) this.wake(); }
  /** Another picture for everything still on a sheet: `change` turns an id into the one it should be. The sheets stay where they are. */
  async layer(change) {
    this.change = change; if (!this.ready) return; await this.building; const run = this.layering = (this.layering ?? 0) + 1;
    for (const old of [...this.packs]) { const pack = await this.addPack(old.sheet, new Set(old.left)), at = this.packs.indexOf(old); if (run !== this.layering || at < 0 || old.left.size !== pack.left.size || this.pulling?.sheet === old || this.inHand?.sheet === old) { this.dropPack(pack); continue; }
      for (const spring of ['x', 'y', 'turn', 'rx', 'ry']) pack[spring] = old[spring]; pack.placed = true; this.packs[at] = pack; this.dropPack(old); this.place(); }
    this.say(); this.wake();
  }
  dark(is) { this.night.to = is ? 1 : 0; if (this.ready) this.wake(); }

  /* The hand */
  move(at, event) {
    const p = this.pointer, now = performance.now(), dt = Math.max(1, now - (p.time ?? now)) / 1000, dx = at.x - p.x, dy = at.y - p.y;
    if (p.time !== undefined) { const much = 1 - Math.exp(-dt * 30); p.vx = mix(p.vx, dx / dt, much); p.vy = mix(p.vy, dy / dt, much); }
    Object.assign(p, at, { time: now }); this.shared.lamp.value.set(at.x / (this.w || 1) * 2, at.y / (this.h || 1) * 2);
    if (p.down && this.rubbing) this.rub(dx, dy);
    if (event.pointerType !== 'touch' && !this.pulling && !this.inHand) this.hover = this.find(at)?.one;
    this.canvas.style.cursor = this.inHand || this.pulling ? 'grabbing' : this.hover || this.bubbleAt(at) || this.back(at) ? 'grab' : ''; this.wake();
  }
  local(pack, at) { const q = turned(at.x - pack.x.at, at.y - pack.y.at, -pack.turn.at); return q; }
  /** What would be picked up here. */
  find(at) {
    const pack = this.packs[0]; if (!pack) return; const q = this.local(pack, at); let best, near = this.size * 0.5;
    for (const one of this.live) if (one.sheet === pack && one.on === 'sheet') { const far = Math.hypot(q.x - one.home.x, q.y - one.home.y); if (far < near) { near = far; best = one; } }
    return best && { one: best, x: q.x - best.home.x, y: q.y - best.home.y };
  }
  inside(pack, at, more = 0) { const q = this.local(pack, at); return Math.abs(q.x) < pack.wide / 2 + more && Math.abs(q.y) < pack.high / 2 + more; }
  back(at) { return this.packs[1] && !this.inside(this.packs[0], at) && this.inside(this.packs[1], at); }
  extent(id, d) { let low = 9, high = -9; for (const [x, y] of this.maps.get(id).spots) { const s = x * d.x + y * d.y; if (s < low) low = s; if (s > high) high = s; } return [low * this.size, high * this.size]; }
  press() {
    const p = this.pointer; if (!this.ready || p.down || this.pulling || this.packs.length < 2) return; p.down = true; p.on = undefined; p.from = { x: p.x, y: p.y, time: performance.now() };
    if (this.inHand) return;
    if (this.bubbleAt(p)) { this.rubbing = true; this.rub(0, 0); return; }
    const hit = this.find(p); if (hit) return this.grab(hit.one, hit, p);
    if (this.inside(this.packs[0], p)) return; if (this.back(p)) return this.swap();
    void this.tug(p);
  }
  grab(one, spot, at) { Object.assign(one, { on: 'pull', spot: { x: spot.x, y: spot.y }, start: { x: at.x, y: at.y }, d: undefined, long: one.long || 0, stuckAt: one.long || 0, step: 4 }); this.pulling = one; this.hover = undefined; one.vinyl.layer(8); this.wake(); }
  /** One that is stuck gives a little at its edge, and that is all it ever gives. */
  async tug(at) {
    for (const one of [...this.live]) if (one.on === 'stuck') { const q = this.onto(one, at); if (this.maps.get(one.id).solid(q.x / this.size, q.y / this.size)) this.keep(one); }
    const s = this.pointer.on = this.stuckAt(at); if (!s || this.pressing) return; if (this.stuck.slice(this.stuck.indexOf(s) + 1).some((o) => this.covers(o, s))) return;
    if (!this.maps.get(s.id).map) { await this.need([s]); if (!this.pointer.down || this.pulling || this.inHand || this.pressing || !this.stuck.includes(s)) return; }
    const x = s.x * this.w, y = s.y * this.h, one = this.make(s.id, s.finish); s.off = true; this.stuck.splice(this.stuck.indexOf(s), 1); this.stuck.push(s); one.entry = s; one.final = true; one.turn = s.turn; one.vinyl.group.position.set(x, y, 0.8); one.vinyl.group.rotation.z = s.turn; one.vinyl.uniforms.under.value = 0.9; this.scene.add(one.vinyl.group); void this.bakeRound(s);
    this.grab(one, turned(at.x - x, at.y - y, -s.turn), at);
  }
  /** The one on top where the pointer is. */
  stuckAt(at) { for (let i = this.stuck.length - 1; i >= 0; i--) { const s = this.stuck[i], q = turned(at.x - s.x * this.w, at.y - s.y * this.h, -s.turn); if (!s.off && this.maps.get(s.id)?.solid(q.x / this.size, q.y / this.size)) return s; } }
  /** Whether one lies on the other. */
  covers(top, under) {
    const x = (top.x - under.x) * this.w, y = (top.y - under.y) * this.h, below = this.maps.get(under.id); if (Math.hypot(x, y) > this.size * 1.3) return false;
    return this.maps.get(top.id).spots.some(([a, b], i) => { if (i % 5) return false; const p = turned(a * this.size, b * this.size, top.turn), q = turned(p.x + x, p.y + y, -under.turn); return below.solid(q.x / this.size, q.y / this.size); });
  }
  release() {
    const p = this.pointer; if (!p.down) return; p.down = false; this.rubbing = false; const quick = performance.now() - p.from.time < 280 && Math.hypot(p.x - p.from.x, p.y - p.from.y) < 6;
    // A press on one that is stuck asks what to do with it. It only ever goes to another hero.
    if (quick && p.on && !this.inHand) { const { off, ...one } = p.on; this.picked?.(one, { x: p.x + this.w / 2, y: this.h / 2 - p.y }); } else if (quick) this.picked?.();
    if (this.pulling) { const one = this.pulling; if (one.self !== undefined) return; if (quick && !one.final && !this.touch) { one.self = 0; one.d = undefined; } else this.letGo(one); return; }
    if (this.inHand) this.throw(this.inHand);
  }
  letGo(one) { this.pulling = undefined; one.on = 'back'; this.wake(); }

  /** Pulls it as far as the hand is. The glue holds on for a moment every time, then gives. */
  pull(one, dt) {
    const p = this.pointer, base = one.final ? one.turn : one.sheet.turn.at; let to = { x: p.x - one.start.x, y: p.y - one.start.y };
    if (one.self !== undefined) { one.self += dt / 0.5; const k = smooth(0, 1, one.self) * this.size * 2.3; to = this.tall ? { x: k * 0.2, y: k } : { x: -k, y: k * 0.35 }; }
    const far = Math.hypot(to.x, to.y); if (far < 3 && !one.d) return; const q = turned(to.x / Math.max(far, 1), to.y / Math.max(far, 1), -base);
    if (!one.d) one.d = q; else if (far > 8) { const k = 1 - Math.exp(-dt * 9), x = mix(one.d.x, q.x, k), y = mix(one.d.y, q.y, k), l = Math.hypot(x, y) || 1; one.d = { x: x / l, y: y / l }; }
    const { d } = one, [low, high] = this.extent(one.id, d), whole = high - low; one.low = low; one.whole = whole;
    // Its edge catches up with the finger first, and is under it from then on.
    const begin = (one.spot.x * d.x + one.spot.y * d.y - low) * smooth(0, this.size * 0.6, far) * 0.5, reach = Math.max(0, turned(to.x, to.y, -base).x * d.x + turned(to.x, to.y, -base).y * d.y) * 0.88 + begin;
    let a = 0, b = this.size * 3; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (this.tip(m, whole, one.final) < reach) a = m; else b = m; } let want = a;
    if (one.final) { const most = Math.min(whole * 0.4, this.size * 0.36); want = most * (1 - Math.exp(-want / most / 1.2)); }
    if (want > one.stuckAt + one.step) { const jump = want - one.stuckAt; one.stuckAt = want - Math.random() * 2; one.step = 2 + Math.random() * 9; sound.tick(clamp(jump / 22, 0, 1)); if (one.sheet) { one.sheet.rx.speed += (Math.random() - 0.5) * 0.35; one.sheet.ry.speed += (Math.random() - 0.5) * 0.35; } }
    else if (want < one.stuckAt - 1) one.stuckAt = want;
    one.long = mix(one.long, one.stuckAt, 1 - Math.exp(-dt * 45));
    if (one.sheet) { const hard = clamp((want - one.stuckAt) / 10 + 0.4, 0, 1.2) * smooth(0, 60, far); one.sheet.ry.to = to.x / Math.max(far, 1) * 0.07 * hard; one.sheet.rx.to = -to.y / Math.max(far, 1) * 0.07 * hard; }
    this.roll(one); if (!one.final && one.stuckAt > whole * 0.9) this.come(one);
  }
  round(long, whole, final) { return (final ? 0.6 : 1) * this.size * mix(0.075, 0.15, clamp(long / whole, 0, 1)); }
  /** How far the edge has come when this much of it is off. */
  tip(long, whole, final) { const r = this.round(long, whole, final), a = long / r; return a < PI ? long - Math.sin(a) * r : 2 * long - PI * r; }
  roll(one) { const u = one.vinyl.uniforms; u.mode.value = 0; u.way.value.set(one.d.x, one.d.y); u.round.value = this.round(one.long, one.whole, one.final); u.front.value = one.low + one.long; }
  /** The last bit lets go all at once. */
  come(one) { one.on = 'come'; one.speed = 500; sound.pop(); const s = one.sheet, d = turned(one.d.x, one.d.y, s.turn.at); s.ry.speed -= d.x * 3.2; s.rx.speed += d.y * 3.2; s.x.speed -= d.x * 90; s.y.speed -= d.y * 90; s.left.delete(one.slot); this.pulling = undefined; this.inHand = one; one.away = one.self !== undefined; this.say(); this.place(); }
  coming(one, dt) {
    one.speed += 9000 * dt; one.long += one.speed * dt; const full = one.whole + PI * this.round(one.whole, one.whole) + 2; if (one.long < full) return this.roll(one);
    one.long = full; const u = one.vinyl.uniforms, base = one.sheet.turn.at, r = this.round(full, one.whole), front = one.low + full, d = one.d, grip = 0.36;
    // From here on it hangs on one spot, not far in from the edge it was pulled by.
    const s = one.low * grip; one.pin = { x: d.x * s, y: d.y * s };
    const folded = 2 * front - s - PI * r, at = turned(one.home.x + d.x * folded, one.home.y + d.y * folded, base); one.vinyl.group.removeFromParent(); this.scene.add(one.vinyl.group);
    Object.assign(one, { on: 'hand', x: one.sheet.x.at + at.x, y: one.sheet.y.at + at.y, vx: 0, vy: 0, high: 6 + 2 * r, turn: base, rest: clamp(base, -0.12, 0.12), spin: 0, flip: spring(PI, 190, 0.42), curl: spring(1.6, 120, 0.3), sx: 0, sy: 0, lx: 0, ly: 0, wave: 0, clock: 0 });
    one.flip.to = 0; one.flip.speed = -9; one.curl.to = 0.85; u.mode.value = 1; u.pin.value.set(one.pin.x, one.pin.y); u.pressed.value = -1; one.vinyl.layer(10); u.under.value = 7.5; this.carry(one, 0.001);
    if (!this.pointer.down && !one.away) this.throw(one);
  }
  carry(one, dt) {
    const p = this.pointer, ax = (p.x - one.x) * 560 - one.vx * 34, ay = (p.y + (this.touch ? this.size * 0.45 : 0) - one.y) * 560 - one.vy * 34; one.vx += ax * dt; one.vy += ay * dt; one.x += one.vx * dt; one.y += one.vy * dt; one.high = mix(one.high, HELD, 1 - Math.exp(-dt * 12));
    // Its middle hangs behind the finger, so it swings.
    const c = turned(-one.pin.x, -one.pin.y, one.turn); one.spin += ((c.x * -ay - c.y * -ax) / (this.size * this.size) * 0.95 - (one.turn - one.rest) * 70 - one.spin * 7) * dt; one.spin = clamp(one.spin, -22, 22); one.turn += one.spin * dt; one.rest += clamp(one.turn - one.rest, -0.4, 0.4) * 0.5 * dt;
    this.sway(one, dt);
    const over = one.sheet && this.packs[0] && this.inside(this.packs[0], p) && !this.packs[0].leaving; if (over !== one.over) { one.over = over; this.place(); }
  }
  /** The air on it. */
  sway(one, dt) {
    const k = 1 - Math.exp(-dt * 14), u = one.vinyl.uniforms, calm = still.matches ? 0.25 : 1; one.sx = mix(one.sx, one.vx, k); one.sy = mix(one.sy, one.vy, k); one.lx = mix(one.lx, one.vx, 1 - Math.exp(-dt * 7)); one.ly = mix(one.ly, one.vy, 1 - Math.exp(-dt * 7));
    const fast = Math.hypot(one.sx, one.sy), wind = turned(one.sx, one.sy, -one.turn), bend = (1 - Math.exp(-fast / 700)) * 2.6 / this.size * calm; one.wave = mix(one.wave, (1 - Math.exp(-fast / 900)) * 0.07 * calm, k); one.clock += dt * (0.5 + clamp(fast / 1500, 0, 1.2));
    u.blow.value.set(wind.x / Math.max(fast, 1) * bend, wind.y / Math.max(fast, 1) * bend); u.wave.value = one.wave; u.clock.value = one.clock; const slow = turned(one.lx, one.ly, -one.turn); u.lean.value.set(clamp(-slow.x / 1500, -0.6, 0.6) * calm, clamp(-slow.y / 1500, -0.6, 0.6) * calm);
    one.flip.step(dt); one.curl.step(dt); u.flip.value = one.flip.at; u.curl.value = (one.curl.at + clamp(-one.flip.speed * 0.13, -2.2, 2.2) * calm) / this.size; this.put(one);
  }
  put(one) { const g = one.vinyl.group; g.position.set(one.x, one.y, 0.8); g.rotation.z = one.turn; one.vinyl.uniforms.high.value = one.high; }
  /** Let go: it flies on the way the hand was going, and lands where that ends. */
  throw(one) {
    const p = this.pointer, lately = performance.now() - p.time < 60, vx = lately ? p.vx : 0, vy = lately ? p.vy : 0; if (one.over) return this.putBack(one);
    const fast = Math.hypot(vx, vy), on = fast > 250 ? Math.min(fast * 0.13, 420) / fast : 0, c = turned(-one.pin.x, -one.pin.y, one.turn), edge = this.size * 0.3, x = clamp(one.x + vx * on + c.x, -this.w / 2 + edge, this.w / 2 - edge) - c.x, y = clamp(one.y + vy * on + c.y, -this.h / 2 + edge, this.h / 2 - edge) - c.y;
    this.inHand = undefined; Object.assign(one, { on: 'fly', from: { x: one.x, y: one.y, high: one.high, flip: one.flip.at }, goal: { x, y }, time: 0, long: 0.13 + clamp(fast / 9000, 0, 0.14), hard: clamp(0.42 + fast / 2600, 0, 1), spin: clamp(one.spin, -5, 5) }); this.say(); this.place(); this.wake();
  }
  putBack(one) {
    this.inHand = undefined; const s = one.sheet; if (!this.packs.includes(s)) { one.over = false; return this.throw(one); }
    const at = turned(one.home.x + one.pin.x, one.home.y + one.pin.y, s.turn.to), whole = 2 * PI; one.turn = ((one.turn - s.turn.to + PI) % whole + whole) % whole - PI + s.turn.to;
    Object.assign(one, { on: 'fly', home2: true, from: { x: one.x, y: one.y, high: one.high, flip: one.flip.at, turn: one.turn }, goal: { x: s.x.to + at.x, y: s.y.to + at.y, turn: s.turn.to }, time: 0, long: 0.26, hard: 0.2, spin: 0 }); this.say(); this.place(); this.wake();
  }
  fly(one, dt) {
    one.time += dt; const t = Math.min(1, one.time / one.long), out = 1 - (1 - t) ** 2, f = one.from; one.x = mix(f.x, one.goal.x, out); one.y = mix(f.y, one.goal.y, out); one.vx = (one.goal.x - f.x) / one.long * (1 - t); one.vy = (one.goal.y - f.y) / one.long * (1 - t);
    if (one.goal.turn !== undefined) one.turn = mix(f.turn, one.goal.turn, out); else one.turn += one.spin * dt;
    // Up a little, then down hard.
    one.high = f.high * (1 - t ** 3) + Math.sin(PI * t) * 46 + 1; one.flip.speed *= 0.8; this.sway(one, dt); one.flip.at = mix(f.flip, 0, out); one.vinyl.uniforms.flip.value = one.flip.at; if (t < 1) return;
    if (one.home2) { one.home2 = false; const s = one.sheet; s.left.add(one.slot); this.drop(one); const again = this.lay(s, one.slot); this.place(); again.long = 0; sound.pat(); s.rx.speed += 1; this.say(); return; }
    this.land(one);
  }
  land(one) {
    // What is still soft underneath goes flat first, so the order stays the order they were stuck in.
    for (const other of [...this.live]) if (other !== one && (other.on === 'stuck' || other.on === 'land')) this.keep(other);
    one.on = 'land'; one.time = 0; one.high = 14; const u = one.vinyl.uniforms; u.pressed.value = -0.5; u.under.value = 0.9; u.touch.value = 2.2; one.vinyl.layer(1.2); one.vinyl.group.position.z = 0.8;
    const c = turned(-one.pin.x, -one.pin.y, one.turn), hard = one.hard; one.entry = { id: one.id, finish: one.finish, x: (one.x + c.x) / this.w, y: (one.y + c.y) / this.h, turn: one.turn, off: true }; this.stuck.push(one.entry);
    sound.slap(hard); this.wall.hit.set(one.x + c.x, one.y + c.y, 0, 0.35 + hard); const fast = Math.hypot(one.sx, one.sy) || 1; if (!still.matches) { this.kick.x.speed += one.sx / fast * 150 * hard; this.kick.y.speed += (one.sy / fast * 90 - 130) * hard; }
    // The softer it lands, the more air is left under it.
    const many = hard > 0.8 ? 0 : hard > 0.55 ? 1 : 2 + (Math.random() < 0.5 ? 1 : 0), spots = this.maps.get(one.id).spots.filter(([x, y]) => Math.hypot(x, y) < 0.27);
    for (let i = 0, tries = 0; i < many && tries < 40; tries++) { const [x, y] = spots[Math.floor(Math.random() * spots.length)] ?? [0, 0]; if (one.bubbles.some((b) => Math.hypot(b.x - x * this.size, b.y - y * this.size) < this.size * 0.22)) continue; one.bubbles.push({ x: x * this.size, y: y * this.size, r: this.size * (0.11 + Math.random() * 0.05), high: 0, full: this.size * (0.03 + Math.random() * 0.014), out: false }); i++; }
    one.moved?.(true); this.say(); if (one.sheet?.left.size === 0) void this.next();
  }
  /** It meets the wall under the finger, and the rest slaps down after it. */
  settle(one, dt) {
    one.time += dt; const u = one.vinyl.uniforms, t = one.time; u.pressed.value = mix(-0.5, 0.95, clamp(t / 0.11, 0, 1)); one.high = 14; u.squash.value = 1 + (still.matches ? 0 : Math.exp(-t * 13) * Math.cos(t * 42) * 0.075 * one.hard); one.vx = one.vy = 0; this.sway(one, dt); one.vinyl.group.position.z = 0.8;
    this.blow(one, dt); if (t < 0.42) return; u.squash.value = 1; one.on = 'stuck'; if (!one.bubbles.length) this.keep(one);
  }

  /* The air under it */
  blow(one, dt) {
    const list = one.vinyl.uniforms.bubbles.value; one.bubbles = one.bubbles.filter((b) => { b.high = mix(b.high, b.out ? 0 : b.full, 1 - Math.exp(-dt * (b.out ? 26 : 16))); return !b.out || b.high > 0.3; });
    list.forEach((v, i) => { const b = one.bubbles[i]; if (b) v.set(b.x, b.y, b.high, b.r); else v.set(0, 0, 0, 1); });
  }
  onto(one, at) { const q = turned(at.x - one.x, at.y - one.y, -one.turn); return { x: q.x + one.pin.x, y: q.y + one.pin.y }; }
  bubbleAt(at) { for (const one of this.live) if (one.on === 'stuck') { const q = this.onto(one, at), b = one.bubbles.find((b) => !b.out && Math.hypot(b.x - q.x, b.y - q.y) < b.r * 1.5 + 6); if (b) return { one, b, q }; } }
  /** Rub over it and the air goes ahead of the finger, until it finds the edge. */
  rub(dx, dy) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8)), p = this.pointer;
    for (let i = 1; i <= steps; i++) { const hit = this.bubbleAt({ x: p.x - dx * (1 - i / steps), y: p.y - dy * (1 - i / steps) }); if (!hit) continue; const { one, b, q } = hit, go = turned(dx, dy, -one.turn), far = Math.hypot(go.x, go.y); if (!far) continue;
      const want = b.r * 1.5 + 6, gx = go.x / far, gy = go.y / far, ahead = (b.x - q.x) * gx + (b.y - q.y) * gy, push = Math.max(0, want * 0.8 - ahead); b.x += gx * push; b.y += gy * push; b.full *= 0.996;
      if (Math.random() < 0.12) sound.tick(0); if (!this.maps.get(one.id).solid(b.x / this.size, b.y / this.size)) { b.out = true; sound.bubble(); } }
    this.wake();
  }

  /* Every frame */
  wake() { if (this.held) return; this.until = performance.now() + 700; if (!this.frame && this.ready) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }
  tick = (now) => {
    this.frame = 0; let left = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000)); this.last = now;
    while (left > 0) { const dt = Math.min(left, 1 / 120); left -= dt; this.step(dt); }
    this.host.parentElement.style.translate = `${this.kick.x.at.toFixed(2)}px ${(-this.kick.y.at).toFixed(2)}px`;
    this.renderer.render(this.scene, this.camera);
    if (now < this.until || this.inHand || this.pulling) this.frame = requestAnimationFrame(this.tick);
  };
  step(dt) {
    let busy = this.kick.x.step(dt) + this.kick.y.step(dt) > 0.05; if (this.night.step(dt) > 0.002) busy = true; if (this.veil.step(dt) > 0.002) busy = true; this.wall.veil.value = clamp(this.veil.at, 0, 1); this.shared.dark.value = clamp(this.night.at, 0, 1); const hit = this.wall.hit; if (hit.z < 2) { hit.z += dt; busy = true; }
    for (const pack of this.gone ? [...this.packs, this.gone] : this.packs) {
      if (!this.pulling || this.pulling.sheet !== pack) pack.rx.to = pack.ry.to = 0; let moves = 0; for (const key of ['x', 'y', 'turn', 'rx', 'ry']) moves += pack[key].step(dt); if (moves > 0.02) busy = true;
      const g = pack.group; g.position.x = pack.x.at; g.position.y = pack.y.at; g.rotation.set(pack.rx.at, pack.ry.at, pack.turn.at); if (pack === this.gone && Math.abs(pack.x.at - pack.x.to) + Math.abs(pack.y.at - pack.y.to) < 40) { this.dropPack(pack); this.gone = undefined; }
    }
    for (const one of [...this.live]) {
      if (one.on === 'pull') this.pull(one, dt); else if (one.on === 'come') { this.coming(one, dt); busy = true; } else if (one.on === 'hand') this.carry(one, dt); else if (one.on === 'fly') { this.fly(one, dt); busy = true; } else if (one.on === 'land') { this.settle(one, dt); busy = true; }
      else if (one.on === 'stuck') { this.blow(one, dt); if (!one.bubbles.length) this.keep(one); else if (this.rubbing) busy = true; }
      else if (one.on === 'back') { busy = true; if (!one.d) one.long = 0; one.long -= (one.long * 16 + 60) * dt; if (one.long > 0) this.roll(one); else { one.long = 0; one.vinyl.uniforms.front.value = -9999; if (one.d) sound.pat(); one.d = undefined; one.self = undefined; if (one.final) this.keep(one); else { one.on = 'sheet'; one.peek.at = 0; one.sheet.rx.speed += 0.8; this.place(); } } }
      else if (one.on === 'sheet') {
        // The edge next to the pointer comes up a little: this is where it wants to be pulled.
        const near = one === this.hover; one.peek.to = near ? 1 : 0; const moves = one.peek.step(dt); if (near) { const q = this.local(one.sheet, this.pointer), x = one.home.x - q.x, y = one.home.y - q.y, l = Math.hypot(x, y); if (l > 6 && (!one.d || one.peek.at < 0.1)) one.d = { x: x / l, y: y / l }; else one.d ??= { x: -0.8, y: 0.6 }; }
        if (one.d && one.peek.at > 0.004) { const [low, high] = this.extent(one.id, one.d); one.low = low; one.whole = high - low; one.long = Math.max(0, one.peek.at) * one.whole * 0.17; this.roll(one); } else if (one.long) { one.long = 0; one.vinyl.uniforms.front.value = -9999; one.d = undefined; } if (moves > 0.01) busy = true;
      }
    }
    if (busy) this.until = performance.now() + 120;
  }
}
