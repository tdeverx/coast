// Raider: a show that is too long, as something in the bay. Every season is an arm. Every episode someone finishes loads a shot, and the last of a season takes its arm.
import * as THREE from 'three';
import { Movie, calm, clamp, dice, ease, mix, pop, type Hit, type Place, type Weather } from './stage';
import { Sparks, ball, boat, box, coats, glow, group, hue, lighthouse, matt, put, rock, words } from './toys';

const rings = 34, round = 14, cups = 15;
type Arm = { mesh: THREE.Mesh; cups: THREE.InstancedMesh; x: number; z: number; yaw: number; long: number; thick: number; beat: number; curl: number; down: number; hurt: number };
/** They go from the outside in and from side to side, so what is left stands round the head. */
const order = (i: number, of: number) => (i % 2 ? of - 1 - Math.floor(i / 2) : Math.floor(i / 2));
export type Shooter = { who: string; boat: THREE.Group; home: THREE.Vector3; kick: number };

export class Beast implements Place {
  readonly group = new THREE.Group(); readonly movie = new Movie();
  readonly weather: Weather = { top: 0x070d26, middle: 0x182850, low: 0x40578a, sun: 0xd6e2ff, from: [-0.55, 0.62, 0.62], moon: [0.17, 0.135, -1], strong: 2.6, above: 0x7d97d8, below: 0x1a2440, fill: 1.25, deep: 0x0a1c33, shallow: 0x2d6f80, haze: [24, 88], waves: 1.35, stars: 0.8, disc: 0.04 };
  readonly view = { at: [0, 2.7, 0] as [number, number, number], far: 19.5, down: 6, side: 0, near: 10, most: 25, turn: 42 };
  readonly shore: Place['shore'] = { size: 34, draw: (pen) => { for (const [x, z, r] of [[8.6, -3, 1.7], [-9.5, -6, 1.2], [0, 0, 1.6]] as const) { pen.beginPath(); pen.arc(x, z, r, 0, 7); pen.fill(); } } };
  readonly sparks = new Sparks(900); readonly spray = new Sparks(700, false); readonly crew: Shooter[] = [];
  private board = new THREE.CanvasTexture(document.createElement('canvas')); private gauge = words('', { size: 14 });
  onfire?: (at?: THREE.Vector3) => void;
  asleep = false;
  private arms: Arm[] = []; private head = new THREE.Group(); private lids: THREE.Object3D[] = []; private pupils: THREE.Object3D[] = []; private skin!: THREE.MeshStandardMaterial; private inner!: THREE.MeshStandardMaterial; private hurt = 0; private shut = 0; private sunk = 0; private gaze = { x: 0, y: 0 }; private beam: THREE.Object3D; private wait = 2; private shots: THREE.Object3D[] = []; private chest?: THREE.Group; private spots: THREE.MeshStandardMaterial; private little?: THREE.Group; private flash = new THREE.PointLight(hue.glow, 0, 16, 1.6);

  constructor(seasons: number) {
    this.skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, emissive: 0x3a1030, emissiveIntensity: 0.35 }); this.inner = new THREE.MeshStandardMaterial({ color: 0xf2b6a0, roughness: 0.5, emissive: 0x5a2030, emissiveIntensity: 0.4 }); this.spots = new THREE.MeshStandardMaterial({ color: 0x66f0e0, emissive: 0x4fe6d6, emissiveIntensity: 1.5, roughness: 0.4 });
    this.board.colorSpace = THREE.SRGBColorSpace; this.board.generateMipmaps = false; this.board.minFilter = THREE.LinearFilter; this.gauge.material.map = this.board; this.gauge.position.set(0, 6.35, 0); this.group.add(this.gauge);
    this.makeHead(); this.group.add(this.head, this.sparks.points, this.spray.points, this.flash);
    // The arms stand in a wide half circle, so each can be counted.
    const cup = new THREE.TorusGeometry(1, 0.42, 7, 14);
    for (let i = 0; i < seasons; i++) {
      const u = seasons < 2 ? 0 : order(i, seasons) / (seasons - 1) * 2 - 1, x = Math.sign(u || 1) * (1.75 + Math.abs(u) * 4.3), z = 1.3 - Math.pow(Math.abs(u), 1.6) * 2.4 + (i % 2 ? -0.9 : 0.5), geo = new THREE.BufferGeometry(), index: number[] = [];
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((rings + 1) * (round + 1) * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((rings + 1) * (round + 1) * 3), 3)); const tint = new Float32Array((rings + 1) * (round + 1) * 3), dark = new THREE.Color(0x5b2150), warm = new THREE.Color(0xd9607a), pale = new THREE.Color(0xf4b49c), c = new THREE.Color();
      for (let a = 0; a <= rings; a++) for (let b = 0; b <= round; b++) { const s = a / rings, under = Math.pow(Math.max(0, Math.cos(b / round * Math.PI * 2)), 1.5); c.copy(dark).lerp(warm, s * 0.85).lerp(pale, under * 0.9); const o = (a * (round + 1) + b) * 3; tint[o] = c.r; tint[o + 1] = c.g; tint[o + 2] = c.b; if (a < rings && b < round) { const p = a * (round + 1) + b, q = p + round + 1; index.push(p, p + 1, q, q, p + 1, q + 1); } }
      geo.setAttribute('color', new THREE.BufferAttribute(tint, 3)); geo.setIndex(index); const mesh = put(geo, this.skin.clone()); mesh.frustumCulled = false; mesh.userData.id = `arm-${i}`;
      const own = new THREE.InstancedMesh(cup, this.inner, cups); own.frustumCulled = false; own.raycast = () => {}; own.castShadow = true;
      const side = Math.sign(u) || 1; this.arms.push({ mesh, cups: own, x, z, yaw: side > 0 ? 0 : Math.PI, long: 5.6 + (1 - Math.abs(u)) * 0.9 + (i % 3) * 0.35, thick: 0.46, beat: i * 1.7, curl: 1 + (i % 3) * 0.16, down: 0, hurt: 0 }); this.group.add(mesh, own);
    }
    const tower = lighthouse(), foot = rock(1.7, 0.7, 4); foot.position.set(8.6, -0.05, -3); tower.position.set(8.5, 0.6, -3); tower.scale.setScalar(1.15); this.beam = tower.getObjectByName('beam')!; const far = rock(1.2, 1.1, 9, { grass: false }); far.position.set(-9.5, -0.1, -6); this.group.add(foot, tower, far);
    for (const [who, x, z] of [['you', -0.6, 5.6], ['Mira', 2.7, 5.2], ['Joss', -3.7, 5.1], ['Devi', 5.4, 3.9]] as const) { const one = boat(coats[who]!); one.getObjectByName('cannon')!.visible = true; one.scale.setScalar(1.05); one.rotation.y = Math.PI / 2 + x * 0.07; const name = words(who === 'you' ? 'You' : who, { size: 11 }); name.position.y = 1.55; one.add(name); one.visible = who === 'you'; this.group.add(one); this.crew.push({ who, boat: one, home: new THREE.Vector3(x, 0.14, z), kick: 0 }); }
  }
  private makeHead() {
    const dark = new THREE.Color(0x3c1a45), rose = new THREE.Color(0xb8486c), warm = new THREE.Color(0xe88a7c), c = new THREE.Color(), geo = new THREE.SphereGeometry(1, 72, 56), p = geo.attributes.position!, tint: number[] = [], r = dice(3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = clamp((y + 1) / 2), bulb = 1.25 + 0.75 * Math.sin(Math.pow(up, 0.85) * Math.PI) - 0.28 * Math.exp(-Math.pow((up - 0.3) * 9, 2)), bump = 1 + 0.018 * Math.sin(x * 13 + y * 5) * Math.sin(z * 11 - y * 7) + 0.03 * Math.cos(Math.atan2(x, z) * 10) * Math.pow(up, 3), back = Math.pow(up, 2) * 1.35;
      p.setXYZ(i, x * bulb * bump, y * 2.5 * bump + 1.1, z * bulb * 0.92 * bump - back); c.copy(rose).lerp(dark, clamp(up * 1.5 - 0.35)).lerp(warm, clamp(0.55 - up * 1.5) * clamp(z + 0.4)); const s = 0.93 + r() * 0.1; tint.push(c.r * s, c.g * s, c.b * s);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); geo.computeVertexNormals(); const body = put(geo, this.skin); body.userData.id = 'head'; this.head.add(body);
    // The glowing spots, more of them towards the top.
    const caster = new THREE.Raycaster(); body.updateMatrixWorld(); for (let i = 0; i < 46; i++) { const a = r() * 2.5 - 1.25, y = 1.9 + Math.pow(r(), 0.8) * 1.75; caster.set(new THREE.Vector3(Math.sin(a) * 6, y, Math.cos(a) * 6 - 0.6), new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a))); const hit = caster.intersectObject(body)[0]; if (!hit || (Math.abs(hit.point.x) < 1.6 && y < 2.15)) continue; const one = ball(0.045 + r() * 0.06, this.spots, hit.point.toArray() as [number, number, number]); one.scale.z = 0.4; one.lookAt(hit.point.clone().add(hit.face!.normal)); one.raycast = () => {}; one.castShadow = false; this.head.add(one); }
    const iris = document.createElement('canvas'); iris.width = iris.height = 128; const pen = iris.getContext('2d')!, g = pen.createRadialGradient(64, 64, 8, 64, 64, 62); g.addColorStop(0, '#ffe9a0'); g.addColorStop(0.55, '#f7a531'); g.addColorStop(0.92, '#a8421c'); g.addColorStop(1, '#4a1420'); pen.fillStyle = g; pen.fillRect(0, 0, 128, 128); pen.strokeStyle = 'rgba(120,40,10,.35)'; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283; pen.beginPath(); pen.moveTo(64 + Math.cos(a) * 22, 64 + Math.sin(a) * 22); pen.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); pen.stroke(); } const map = new THREE.CanvasTexture(iris); map.colorSpace = THREE.SRGBColorSpace;
    for (const x of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(x * 0.92, 1.52, 1.3); eye.rotation.y = x * 0.3; eye.userData.id = 'eye';
      const disc = put(new THREE.SphereGeometry(0.385, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.42).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.75, roughness: 0.18 }), [0, 0, 0.1]); const uv = disc.geometry.attributes.uv!, q = disc.geometry.attributes.position!; for (let i = 0; i < uv.count; i++) uv.setXY(i, q.getX(i) / 0.76 + 0.5, q.getY(i) / 0.76 + 0.5);
      const slit = put(new THREE.SphereGeometry(0.13, 20, 14), matt(0x0c0712, { rough: 0.12 }), [0, 0, 0.46]); slit.scale.set(1.35, 0.72, 0.28); const shine = ball(0.045, matt(0xffffff, { light: 1.4 }), [-0.09, 0.1, 0.5]); this.pupils.push(slit);
      const socket = put(new THREE.TorusGeometry(0.43, 0.13, 14, 36), this.flat(0xa03f64), [0, 0, 0.12]);
      // The lid hangs lower on the inside, which is what makes it cross.
      const lid = put(new THREE.SphereGeometry(0.47, 30, 20, 0, Math.PI * 2, 0, Math.PI / 2), this.flat(0x8a3560), [0, 0.02, 0.09]); lid.rotation.z = x * 0.34; lid.rotation.x = -0.3; this.lids.push(lid);
      eye.add(disc, slit, shine, socket, lid); const light = glow(0xffa53a, 2, 0.32); light.position.z = 0.5; eye.add(light); this.head.add(eye);
    }
  }
  private flat(colour: number) { return new THREE.MeshStandardMaterial({ color: colour, roughness: 0.45, emissive: 0x3a1030, emissiveIntensity: 0.35 }); }

  /** What is left of it, over its head: a piece for every season. */
  health(name: string, left: number, total: number, seasons: number) {
    const k = 3, wide = 460, high = 58, c = this.board.image as HTMLCanvasElement, p = c.getContext('2d')!; c.width = wide * k; c.height = high * k; p.scale(k, k); p.fillStyle = '#f1f3f7'; p.textBaseline = 'alphabetic'; p.shadowColor = 'rgba(5,9,24,.9)'; p.shadowBlur = 8 * k; p.font = '800 20px Inter, system-ui, sans-serif'; p.fillText(name, 6, 24); p.font = '650 14px Inter, system-ui, sans-serif'; p.textAlign = 'right'; p.fillText(left > 0 ? `${left} ${left === 1 ? 'episode' : 'episodes'} left` : 'Beaten', wide - 6, 24);
    const gap = 4, w = (wide - 12 - gap * (seasons - 1)) / seasons, share = (total - left) / total * seasons; for (let i = 0; i < seasons; i++) { const full = clamp(i + 1 - share), x = 6 + i * (w + gap); p.shadowBlur = 0; p.fillStyle = 'rgba(241,243,247,.22)'; p.beginPath(); p.roundRect(x, 36, w, 10, 5); p.fill(); if (full > 0) { p.save(); p.clip(); p.fillStyle = '#ff626e'; p.fillRect(x + w * (1 - full), 36, w * full, 10); p.restore(); } }
    this.board.needsUpdate = true; this.gauge.userData.px = [wide, high];
  }

  touch = () => [this.head, ...this.arms.filter(({ down }) => down < 0.5).map(({ mesh }) => mesh)];
  point() {}
  press(hit?: Hit) { this.onfire?.(hit?.point); }
  /** Who is out on the water. */
  join(who: string, is: boolean) { const one = this.crew.find((some) => some.who === who)!; if (one.boat.visible === is) return; one.boat.visible = true; const from = one.home.clone().add(new THREE.Vector3(Math.sign(one.home.x || 1) * 6, 0, 5)); this.movie.run(1.6, (t) => one.boat.position.lerpVectors(from, one.home, is ? ease(t) : 1 - ease(t)), { done: () => (one.boat.visible = is) }); }
  /** An arm that is gone, without a word. */
  gone(arm: number) { this.arms[arm]!.down = 1; }
  back() { for (const one of this.arms) one.down = 0; this.sunk = 0; this.asleep = false; this.head.visible = true; for (const one of [this.chest, this.little]) if (one) this.group.remove(one); }

  /** A shot from someone's boat. Without a place to go it finds the arm of the season. */
  fire(who: string, arm: number, at?: THREE.Vector3, then?: () => void) {
    const one = this.crew.find((some) => some.who === who)!, from = one.boat.localToWorld(new THREE.Vector3(0.7, 0.3, 0)), aim = at?.clone() ?? this.tipOf(arm), mid = from.clone().lerp(aim, 0.5); mid.y += 2.6; const path = new THREE.QuadraticBezierCurve3(from, mid, aim), shot = group(ball(0.13, matt(hue.glow, { light: 4 }))), shine = glow(hue.glow, 1.9, 0.9); shot.add(shine); this.group.add(shot);
    one.kick = 1; this.asleep = false; this.sparks.burst(from, { many: 24, fast: 2.6, up: 0.8, size: 0.12, over: 0.5 }); this.flash.position.copy(from); this.flash.intensity = 40;
    this.movie.run(0.62, (t) => { shot.position.copy(path.getPoint(t)); this.flash.position.copy(shot.position); this.sparks.burst(shot.position, { many: 2, colour: 0xff9a4a, fast: 0.3, up: 0.1, size: 0.13, over: 0.45, fall: 0.6 }); }, { done: () => { this.group.remove(shot); this.hurt = 1; const hit = this.arms[arm]; if (hit) hit.hurt = 1; this.flash.intensity = 90; this.sparks.burst(aim, { many: 80, fast: 4.2, up: 1.4, size: 0.17, over: 0.8 }); this.sparks.burst(aim, { many: 24, colour: 0x66f0e0, fast: 3, up: 2, size: 0.12, over: 1 }); then?.(); } });
  }
  private tipOf(arm: number) { const one = this.arms[arm]; if (!one || one.down > 0.5) return new THREE.Vector3(0, 2.4, 1.2); const p = one.mesh.geometry.attributes.position!, i = Math.floor(rings * 0.42) * (round + 1); return new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i) + 0.3); }
  /** The season is done: its arm goes under, and something comes up where it was. */
  fell(arm: number, then?: () => void) {
    const one = this.arms[arm]!, where = new THREE.Vector3(one.x, 0.1, one.z); this.movie.run(2.3, (t) => { one.down = ease(t); if (Math.random() < 0.6) this.spray.burst(where, { many: 7, colour: 0xd8ecff, fast: 1.8, up: 3.2, size: 0.17, over: 0.9, fall: 8, wide: 1.1 }); }, { done: () => { this.bring(where); then?.(); } });
  }
  private bring(from: THREE.Vector3) {
    if (this.chest) this.group.remove(this.chest); const wood = matt(hue.wood), brass = matt(hue.brass, { metal: 0.75, rough: 0.28 }), lid = group(put(new THREE.CylinderGeometry(0.27, 0.27, 0.78, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), wood, [0, 0, 0.27]), ...[-0.27, 0.27].map((x) => put(new THREE.CylinderGeometry(0.283, 0.283, 0.08, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), brass, [x, 0, 0.27]))), one = group(box(0.78, 0.4, 0.54, wood, [0, 0, 0]), ...[-0.27, 0.27].map((x) => box(0.08, 0.41, 0.56, brass, [x, 0, 0], undefined, 0.02)), box(0.15, 0.17, 0.05, brass, [0, 0.16, 0.28])); lid.position.set(0, 0.2, -0.27); one.add(lid); const shine = glow(hue.glow, 2.6, 0); shine.position.y = 0.35; one.add(shine); this.chest = one; this.group.add(one);
    const to = this.crew[0]!.home.clone().add(new THREE.Vector3(1.75, 0.1, -0.5)); this.movie.run(2.2, (t) => { one.position.lerpVectors(from, to, ease(t)); one.position.y = 0.12 + Math.sin(t * 9) * 0.05; one.rotation.y = t * 5.6 + 0.3; one.scale.setScalar(Math.max(0.01, pop(t * 2.4)) * 1.1); }, { done: () => this.movie.run(0.9, (t) => { lid.rotation.x = -pop(t) * 1.25; (shine.material as THREE.SpriteMaterial).opacity = t * 0.85; }, { done: () => this.sparks.burst(one.position.clone().setY(0.6), { many: 60, fast: 1.6, up: 2.6, size: 0.12, over: 1.3, fall: 2.6 }) }) });
  }
  /** All of it is done. It goes down, and a small one comes up that wants to be friends. */
  beaten(then?: () => void) {
    this.movie.run(3.2, (t) => { this.sunk = ease(t); this.hurt = 1 - t; if (Math.random() < 0.7) this.spray.burst(new THREE.Vector3(0, 0.1, 0.6), { many: 12, colour: 0xd8ecff, fast: 2.6, up: 4, size: 0.2, over: 1.1, fall: 8, wide: 3 }); }, { done: () => {
      this.head.visible = false; const one = this.little = this.small(); this.group.add(one); const to = this.crew[0]!.home.clone().add(new THREE.Vector3(-2, 0.05, -1.1)); this.movie.run(1.4, (t) => { one.position.copy(to); one.position.y = mix(-1.2, 0.05, pop(t)); }); this.spray.burst(to, { many: 40, colour: 0xd8ecff, fast: 1.6, up: 3, size: 0.12, fall: 7 });
      for (let i = 0; i < 9; i++) this.movie.run(0.1, () => {}, { wait: 0.4 + i * 0.42, done: () => this.sparks.burst(new THREE.Vector3((Math.random() - 0.5) * 13, 5 + Math.random() * 3.5, -4), { many: 90, colour: [hue.glow, hue.rose, 0x66f0e0, hue.sky][i % 4]!, fast: 5, up: 0.6, size: 0.17, over: 1.5, fall: 2.4 }) }); then?.();
    } });
  }
  small() {
    const pink = matt(0xd9607a, { rough: 0.45 }), dark = matt(0x0c0712, { rough: 0.15 }), head = ball(0.44, pink, [0, 0.56, 0]); head.scale.set(1, 1.18, 0.95); const arms = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 6.283 + 0.3; return put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.2, 0.2], [0.44, 0.06], [0.62, 0.16], [0.6, 0.32]].map(([r, y]) => new THREE.Vector3(Math.cos(a) * r!, y!, Math.sin(a) * r!))), 16, 0.075, 10), pink); });
    return group(head, ...arms, ...[-0.17, 0.17].flatMap((x) => [ball(0.11, matt(0xffffff, { rough: 0.2 }), [x, 0.58, 0.36]), ball(0.062, dark, [x, 0.58, 0.45])]), ...[-0.3, 0.3].map((x) => ball(0.06, matt(0xf4a8b8), [x, 0.44, 0.36])));
  }

  tick(seconds: number, clock: number) {
    this.movie.tick(seconds); this.sparks.tick(seconds); this.spray.tick(seconds); this.beam.rotation.y = clock * 0.5; this.flash.intensity *= Math.exp(-seconds * 7);
    this.hurt = Math.max(0, this.hurt - seconds * 1.5); const rest = this.asleep ? 1 : 0; this.shut = mix(this.shut, rest, Math.min(1, seconds * 1.6)); this.wait -= seconds; if (this.wait < -0.16) this.wait = 2.4 + Math.random() * 3.5;
    const blink = this.wait < 0 ? 1 : 0, closed = Math.max(this.shut, blink, this.hurt * 0.75);
    for (const lid of this.lids) lid.rotation.x = mix(lid.rotation.x, mix(-0.22, 1.35, closed), Math.min(1, seconds * 18));
    if (Math.random() < seconds * 0.6) this.gaze = { x: Math.random() * 2 - 1, y: Math.random() * 1.2 - 0.9 }; for (const one of this.pupils) { one.position.x = mix(one.position.x, this.gaze.x * 0.1, Math.min(1, seconds * 5)); one.position.y = mix(one.position.y, this.gaze.y * 0.06, Math.min(1, seconds * 5)); }
    const breath = Math.sin(clock * (1.1 - this.shut * 0.5)); this.head.position.set(Math.sin(this.hurt * 34) * this.hurt * 0.16, 0.18 + breath * 0.09 - this.sunk * 5.4 - this.shut * 0.45, -0.35 - this.hurt * 0.4); this.head.rotation.set(-this.hurt * 0.16 + this.shut * 0.1, Math.sin(clock * 0.35) * 0.1 * (1 - this.shut), Math.sin(clock * 0.5) * 0.025); this.head.scale.set(1.12 + breath * 0.012, 1.12 - breath * 0.012, 1.12);
    this.skin.emissiveIntensity = 0.35 + this.hurt * 2.2; this.spots.emissiveIntensity = (1.1 + 0.6 * Math.sin(clock * 1.5)) * (1 - this.shut * 0.8);
    for (const arm of this.arms) this.bend(arm, seconds, clock);
    for (const one of this.crew) { if (!one.boat.visible) continue; one.kick = Math.max(0, one.kick - seconds * 2.4); if (!this.movieBusy(one)) one.boat.position.copy(one.home); one.boat.position.y = 0.14 + Math.sin(clock * 1.4 + one.home.x) * 0.07; one.boat.position.z += one.kick * 0.24; one.boat.rotation.z = Math.sin(clock * 1.7 + one.home.x) * 0.05 + one.kick * 0.13; one.boat.rotation.x = Math.sin(clock * 1.1 + one.home.x) * 0.06; }
    if (this.chest) this.chest.position.y += Math.sin(clock * 1.6) * 0.0008; if (this.little && this.little.position.y > 0) { this.little.position.y = 0.09 + Math.sin(clock * 2.3) * 0.06; this.little.rotation.y = Math.sin(clock * 0.9) * 0.4; }
  }
  private movieBusy(one: Shooter) { return one.boat.position.distanceTo(one.home) > 0.6 && one.boat.position.lengthSq() > 0; }
  /** An arm is one line that turns more and more towards its tip, with a skin round it. */
  private bend(arm: Arm, seconds: number, clock: number) {
    arm.hurt = Math.max(0, arm.hurt - seconds * 0.9); const gone = arm.down >= 1; arm.mesh.visible = arm.cups.visible = !gone && this.sunk < 1; if (!arm.mesh.visible) return;
    const p = arm.mesh.geometry.attributes.position!, n = arm.mesh.geometry.attributes.normal!, step = arm.long / rings, quiet = 1 - this.shut * 0.72, t = clock * 0.85 * quiet + arm.beat, side = Math.cos(arm.yaw), sway = Math.sin(t * 0.7) * 0.24 * quiet, low = -1 - arm.down * (arm.long + 0.6) - this.sunk * 7 - this.shut * 1.3;
    const ys = Math.sin(sway), yc = Math.cos(sway); let x = 0, y = low, way = 1.72 + Math.sin(t) * 0.09; const spot = new THREE.Object3D(); let cup = 0;
    (arm.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35 + arm.hurt * 3;
    for (let a = 0; a <= rings; a++) {
      const s = a / rings, thick = arm.thick * Math.pow(1 - s, 0.72) * (1 + 0.05 * Math.sin(s * 30 - t * 2)) + 0.022, bend = (-0.045 + 0.5 * Math.pow(s, 2.3) * arm.curl + 0.05 * Math.sin(s * 5 - t * 1.5) + arm.hurt * 0.12 * Math.sin(s * 13 + clock * 22)) * (calm ? 1 : 1); way -= bend;
      const cx = Math.cos(way), cy = Math.sin(way); if (a) { x += cx * step; y += cy * step; }
      // Across the line in its own plane, and straight out of it. The pale side is the inside of the curl.
      for (let b = 0; b <= round; b++) { const o = b / round * Math.PI * 2, u = Math.cos(o), v = Math.sin(o), lx = x + cy * u * thick, ly = y - cx * u * thick, lz = v * thick, nx = cy * u, ny = -cx * u; p.setXYZ(a * (round + 1) + b, arm.x + (lx * yc) * side + lz * ys * side, ly, arm.z + lx * ys * -1 * 0.8 + lz * yc * side); n.setXYZ(a * (round + 1) + b, nx * side, ny, v * side); }
      if (a > 3 && a % 2 === 0 && cup < cups) { const lx = x + cy * thick * 0.94, ly = y - cx * thick * 0.94; spot.position.set(arm.x + lx * yc * side, ly, arm.z - lx * ys * 0.8); spot.lookAt(spot.position.x + cy * side, spot.position.y - cx, spot.position.z); spot.scale.setScalar(thick * 0.42); spot.updateMatrix(); arm.cups.setMatrixAt(cup++, spot.matrix); }
    }
    for (; cup < cups; cup++) { spot.scale.setScalar(0.0001); spot.updateMatrix(); arm.cups.setMatrixAt(cup, spot.matrix); }
    p.needsUpdate = n.needsUpdate = arm.cups.instanceMatrix.needsUpdate = true; arm.mesh.geometry.boundingSphere = null;
  }
}
