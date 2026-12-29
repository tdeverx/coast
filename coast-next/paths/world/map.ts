// Explorer: the world as a table of land under fog. What you watch blows the fog off the country it is from, puts something of its genre there, and lights the lamp of its decade.
import * as THREE from 'three';
import countries from './map.json';
import { Movie, clamp, dice, ease, mix, pop, type Hit, type Place, type Weather } from './stage';
import { Mist, Sparks, ball, boat, box, coats, cone, glow, group, hue, lamp, matt, pine, put, rod, tree, words } from './toys';

export const genres = ['Drama', 'Crime', 'Horror', 'Sci-fi', 'Romance', 'Fantasy', 'Western', 'Comedy', 'Adventure'] as const;
export type Genre = (typeof genres)[number];
export const decades = [1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
/** Names the drawing shortens. */
const full: Record<string, string> = { 'United States of America': 'United States', 'Dem. Rep. Congo': 'DR Congo', 'W. Sahara': 'Western Sahara', 'Dominican Rep.': 'Dominican Republic', 'Central African Rep.': 'Central African Republic', 'Eq. Guinea': 'Equatorial Guinea', 'S. Sudan': 'South Sudan', 'Bosnia and Herz.': 'Bosnia and Herzegovina', 'Falkland Is.': 'Falkland Islands', 'Solomon Is.': 'Solomon Islands', 'Fr. S. Antarctic Lands': 'French Southern Lands', 'N. Cyprus': 'Northern Cyprus', Macedonia: 'North Macedonia' };
const drop = 0.9;
type Land = { name: string; rings: number[][]; mesh: THREE.Mesh; middle: [number, number]; room: number; spots: [number, number, number][]; own: THREE.Color; seen: number; toys: number };

const windows = (high: number) => { const c = document.createElement('canvas'); c.width = 32; c.height = 64; const p = c.getContext('2d')!, r = dice(high * 100); p.fillStyle = '#26304d'; p.fillRect(0, 0, 32, 64); for (let y = 4; y < 60; y += 9) for (let x = 4; x < 28; x += 9) { p.fillStyle = r() > 0.35 ? '#ffd58a' : '#3b476b'; p.fillRect(x, y, 5, 5); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.7 }); };
const wall = [windows(1), windows(2), windows(3)];
/** What a genre looks like on the map. */
export const toy: Record<Genre, () => THREE.Group> = {
  Drama: () => { const roof = put(new THREE.CylinderGeometry(0.001, 0.34, 0.24, 4), matt(hue.clay), [0, 0.42, 0], [0, Math.PI / 4, 0]); roof.scale.z = 0.86; return group(box(0.42, 0.32, 0.36, matt(hue.cream), [0, 0.16, 0]), roof, box(0.1, 0.18, 0.02, matt(hue.bark), [0.08, 0.1, 0.185]), box(0.09, 0.09, 0.02, matt(hue.glow, { light: 1.2 }), [-0.09, 0.2, 0.185]), box(0.07, 0.18, 0.07, matt(hue.stone), [0.12, 0.52, -0.04]), put(new THREE.SphereGeometry(0.11, 14, 10), matt(hue.leaf), [-0.29, 0.09, 0.12])); },
  Crime: () => group(...([[0, 0, 0.78, 0], [0.24, 0.05, 0.5, 1], [-0.23, 0.04, 0.6, 2], [0.06, 0.24, 0.36, 1], [-0.12, -0.22, 0.95, 0]] as const).map(([x, z, h, k]) => put(new THREE.BoxGeometry(0.2, h, 0.2), wall[k]!, [x, h / 2, z]))),
  Horror: () => { const bark = matt(0x3a3142), limb = (x: number, y: number, z: number, high: number, turn: number, lean = 0) => rod(0.012, 0.03, high, bark, [x, y, z], [lean, 0, turn], 7); return group(rod(0.035, 0.08, 0.6, bark, [0, 0.3, 0], [0, 0, 0.12], 8), limb(-0.14, 0.68, 0, 0.36, 0.8), limb(0.1, 0.66, 0.02, 0.34, -0.75), limb(-0.02, 0.8, -0.02, 0.36, 0.1, 0.3), limb(-0.29, 0.86, 0, 0.18, 0.1), limb(0.24, 0.82, 0.04, 0.16, 0.2), ...([[0.28, 0.12], [-0.26, 0.2]] as const).map(([x, z]) => group(box(0.13, 0.2, 0.05, matt(hue.stone), [x, 0.1, z], [0, 0, x * 0.4], 0.02))), ball(0.035, matt(0xd7f59a, { light: 1.6 }), [0.1, 0.44, 0.08])); },
  'Sci-fi': () => { const red = matt(hue.red, { rough: 0.5 }), fins = [0, 1, 2].map((i) => { const g = group(box(0.03, 0.24, 0.17, red, [0, 0.16, 0.17], [0.35, 0, 0])); g.rotation.y = i * 2.094; return g; }); return group(put(new THREE.LatheGeometry(new THREE.SplineCurve([[0.001, 0.08], [0.11, 0.1], [0.16, 0.36], [0.12, 0.62], [0.001, 0.88]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(24), 24), matt(hue.white, { rough: 0.35 })), cone(0.076, 0.2, red, [0, 0.82, 0]), put(new THREE.TorusGeometry(0.055, 0.016, 10, 20), matt(hue.brass, { metal: 0.7, rough: 0.3 }), [0, 0.46, 0.15]), ball(0.05, matt(hue.sky, { light: 0.6 }), [0, 0.46, 0.125]), ...fins); },
  Romance: () => { const a = tree(hue.blossom, 1), b = tree(0xf7c6cf, 0.72); b.position.set(0.3, 0, 0.1); return group(a, b, box(0.24, 0.03, 0.09, matt(hue.plank), [-0.18, 0.1, 0.24]), box(0.02, 0.1, 0.07, matt(hue.ink), [-0.27, 0.05, 0.24]), box(0.02, 0.1, 0.07, matt(hue.ink), [-0.09, 0.05, 0.24])); },
  Fantasy: () => { const w = matt(0xcfc7d8), roof = matt(hue.violet, { rough: 0.6 }), tower = (x: number, z: number, h: number, s = 1) => [rod(0.09 * s, 0.1 * s, h, w, [x, h / 2, z]), cone(0.13 * s, 0.24 * s, roof, [x, h + 0.12 * s, z])]; return group(box(0.42, 0.26, 0.3, w, [0, 0.13, 0]), ...tower(-0.21, 0.13, 0.42), ...tower(0.21, 0.13, 0.42), ...tower(0, -0.08, 0.62, 1.25), box(0.11, 0.17, 0.03, matt(hue.bark), [0, 0.09, 0.15]), ball(0.02, matt(hue.glow, { light: 2 }), [0, 0.5, 0.05])); },
  Western: () => { const c = matt(hue.leaf), arm = (x: number) => [rod(0.04, 0.04, 0.15, c, [x / 2 + Math.sign(x) * 0.02, 0.3, 0], [0, 0, Math.PI / 2], 10), rod(0.036, 0.04, 0.17, c, [x, 0.37, 0], undefined, 10), ball(0.038, c, [x, 0.455, 0])]; return group(rod(0.26, 0.36, 0.42, matt(hue.clay), [-0.2, 0.21, -0.12], undefined, 9), rod(0.27, 0.27, 0.06, matt(0xb8623f), [-0.2, 0.3, -0.12], undefined, 9), group(rod(0.055, 0.06, 0.52, c, [0.22, 0.26, 0.1], undefined, 12), ball(0.056, c, [0.22, 0.52, 0.1])), Object.assign(group(...arm(0.14), ...arm(-0.13)), {}).translateX(0.22).translateZ(0.1)); },
  Comedy: () => { const c = document.createElement('canvas'); c.width = 256; c.height = 8; const p = c.getContext('2d')!; for (let i = 0; i < 16; i++) { p.fillStyle = i % 2 ? '#f6ead4' : '#d2524a'; p.fillRect(i * 16, 0, 16, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }); return group(put(new THREE.CylinderGeometry(0.32, 0.29, 0.28, 32), s, [0, 0.14, 0]), put(new THREE.LatheGeometry([[0.37, 0.25], [0.35, 0.29], [0.17, 0.4], [0.05, 0.56], [0.001, 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 32), s), rod(0.008, 0.008, 0.16, matt(hue.ink), [0, 0.66, 0], undefined, 6), box(0.11, 0.06, 0.01, matt(hue.gold), [0.06, 0.71, 0]), box(0.12, 0.2, 0.02, matt(hue.wine), [0, 0.1, 0.3])); },
  Adventure: () => { const a = cone(0.34, 0.62, matt(hue.stone), [0, 0.31, 0], 7), snow = cone(0.135, 0.245, matt(hue.white), [0, 0.505, 0], 7), b = pine(0.42), c = pine(0.34); b.position.set(0.3, 0, 0.12); c.position.set(-0.28, 0, 0.18); return group(a, snow, b, c); },
};

export class WorldMap implements Place {
  readonly group = new THREE.Group(); readonly movie = new Movie();
  readonly weather: Weather = { top: 0x31518c, middle: 0x7fa4c9, low: 0xe9cdb8, sun: 0xffdcb0, from: [-0.62, 0.66, 0.42], strong: 3.1, above: 0xcfe0ff, below: 0x7a6a6a, fill: 1.15, deep: 0x1d5470, shallow: 0x4fa3a4, haze: [34, 95], waves: 0.55, stars: 0, disc: 0 };
  readonly view = { at: [0, 0, 0.7] as [number, number, number], far: 23, down: 49, side: 0, near: 7, most: 28, roam: 10 };
  readonly shore: Place['shore'];
  readonly lands = new Map<string, Land>(); readonly sparks = new Sparks(600, false);
  /** Hears what someone pressed. */
  onpick?: (name?: string) => void;
  private mist: Mist; private name = words('', { size: 14, plate: true }); private lamps = new Map<number, THREE.Group>(); private flags = new Map<string, THREE.Object3D[]>(); private plane = this.makePlane(); private place: [number, number] = [0, 0]; private boats: { boat: THREE.Object3D; path: THREE.CatmullRomCurve3; at: number }[] = []; private lift?: Land; private pages: THREE.Object3D[] = [];

  constructor(was: { country: string; genre: Genre; decade: number }[]) {
    const tones = [0xdba858, 0xc9794a, 0x8fa651, 0xb9884f, 0x6d9c74, 0xe0bd62].map((one) => new THREE.Color(one)), r = dice(11), puffs: ConstructorParameters<typeof Mist>[0] = [];
    for (const { name: short, rings: raw } of countries as { name: string; rings: number[][] }[]) {
      const name = full[short] ?? short, rings = raw.map((ring) => ring.map((v, i) => (i % 2 ? v - drop : v)));
      const parts = rings.map((ring) => { const s = new THREE.Shape(); for (let i = 0; i < ring.length; i += 2) i ? s.lineTo(ring[i]!, ring[i + 1]!) : s.moveTo(ring[0]!, ring[1]!); return s; });
      const geo = new THREE.ExtrudeGeometry(parts, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.012, bevelOffset: -0.014, bevelSegments: 2 }).rotateX(-Math.PI / 2);
      const own = tones[Math.floor(r() * tones.length)]!.clone().multiplyScalar(0.94 + r() * 0.12), stuff = new THREE.MeshStandardMaterial({ color: 0x4d6079, roughness: 0.88 }), mesh = put(geo, stuff); mesh.scale.y = 0.45; mesh.userData.id = name; this.group.add(mesh);
      const spots = this.spots(rings), [x = 0, y = 0, room = 0.05] = spots[0] ?? [], land: Land = { name, rings, mesh, middle: [x, -y], room, spots, own, seen: 0, toys: 0 }; this.lands.set(name, land);
      const step = 0.4; let had = 0; const [a, b, c, d] = bounds(rings);
      for (let i = a; i < c; i += step) for (let j = b; j < d; j += step) { const u = i + r() * step, v = j + r() * step; if (inside(rings, u, v)) { puffs.push({ x: u, y: 0.24 + r() * 0.16, z: -v, size: 0.82 + r() * 0.5, of: name }); had++; } }
      if (!had) puffs.push({ x, y: 0.22, z: -y, size: Math.max(0.34, room * 5), of: name });
    }
    this.mist = new Mist(puffs, { light: 0xfdf6ee, dark: 0xb4c4db });
    this.shore = { size: 30, draw: (pen) => { for (const { rings } of this.lands.values()) for (const ring of rings) { pen.beginPath(); for (let i = 0; i < ring.length; i += 2) pen.lineTo(ring[i]!, -ring[i + 1]!); pen.closePath(); pen.fill(); pen.lineWidth = 0.12; pen.stroke(); } pen.fillRect(-9.2, 5.95, 18.4, 0.9); } };
    // The decades stand along the quay at the foot of the map.
    const quay = group(box(18.4, 0.3, 0.86, matt(hue.plank), [0, 0.06, 6.4], undefined, 0.05)); for (let i = 0; i < 46; i++) quay.add(box(0.015, 0.012, 0.84, matt(hue.wood), [-9 + i * 0.4, 0.212, 6.4], undefined, 0.002)); for (let i = 0; i < 12; i++) quay.add(rod(0.07, 0.07, 0.7, matt(hue.bark), [-9 + i * 1.636, -0.1, 6.86], undefined, 8)); this.group.add(quay);
    decades.forEach((decade, i) => { const one = lamp(), x = -8.2 + i * 1.64; one.position.set(x, 0.2, 6.3); one.scale.setScalar(1.05); this.group.add(one); this.lamps.set(decade, one); const said = words(`${decade}s`, { size: 11 }); said.position.set(x, 0.2, 6.98); this.group.add(said); });
    ([['Mira', [[-6.6, 1.6], [-4.6, 3.4], [-3.4, 1.8], [-4.4, 0]]], ['Joss', [[3.6, 3.6], [6.4, 4], [7, 2.6], [4.6, 2.4]]], ['Devi', [[-10.6, 0.5], [-9.8, 2.6], [-8.8, 3.6], [-10.2, 3.9]]]] as const).forEach(([who, points], i) => { const one = boat(coats[who]!); one.scale.setScalar(0.42); one.position.y = 0.09; this.group.add(one); this.boats.push({ boat: one, path: new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0.09, z)), true), at: i * 0.3 }); });
    this.name.visible = false; this.plane.visible = false; this.group.add(this.mist.mesh, this.sparks.points, this.name, this.plane);
    for (const { country, genre, decade } of was) this.show(country, genre, decade);
  }
  touch = () => [...this.lands.values()].map(({ mesh }) => mesh);
  get names() { return [...this.lands.keys()]; }
  has(name: string) { return (this.lands.get(name)?.seen ?? 0) > 0; }

  /** Clear already, without a word. */
  private show(country: string, genre: Genre, decade: number) { const land = this.lands.get(country); if (!land) return; land.seen++; this.mist.blow(country, 1); land.mesh.scale.y = 1; (land.mesh.material as THREE.MeshStandardMaterial).color.copy(land.own); this.stand(land, genre)?.scale.setScalar(this.large(land)); this.lamps.get(decade)?.userData.light(1); }
  private large(land: Land) { return clamp(land.room * 2.1, 0.3, 1.05); }
  /** The next free place on it for something of a genre. */
  private stand(land: Land, genre: Genre) { const spot = land.spots[land.toys]; if (!spot || (land.toys && spot[2] < 0.12)) return; land.toys++; const one = toy[genre](); one.position.set(spot[0], 0.22, -spot[1]); one.rotation.y = (spot[0] * 7) % 0.6 - 0.3; one.traverse((part) => { part.raycast = () => {}; }); this.group.add(one); return one; }

  /** Someone watched something from there. `hear` is told once it is clear. */
  watch(country: string, genre: Genre, decade: number, hear?: (fresh: boolean) => void) {
    const land = this.lands.get(country); if (!land) return;
    const fresh = !land.seen; land.seen++;
    const [x, z] = land.middle, from = this.place, far = Math.hypot(x - from[0], z - from[1]), over = 1 + Math.min(1, far * 0.08), arc = 0.9 + far * 0.13;
    const at = (t: number) => new THREE.Vector3(mix(from[0], x, t), 0.62 + Math.sin(t * Math.PI) * arc, mix(from[1], z, t)); this.plane.visible = true;
    this.movie.run(over, (t) => { const e = ease(t); this.plane.position.copy(at(e)); if (e < 0.995) this.plane.lookAt(this.group.localToWorld(at(Math.min(1, e + 0.02)))); if (Math.random() < 0.5) this.sparks.burst(this.plane.position, { many: 1, colour: 0xffffff, fast: 0.05, up: 0, size: 0.09, over: 0.9, fall: 0 }); }, { done: () => { this.place = [x, z]; this.clear(land, genre, decade, fresh, hear); } });
  }
  private clear(land: Land, genre: Genre, decade: number, fresh: boolean, hear?: (fresh: boolean) => void) {
    const [x, z] = land.middle, stuff = land.mesh.material as THREE.MeshStandardMaterial, dull = stuff.color.clone(), one = this.stand(land, genre), size = this.large(land);
    if (fresh) { this.movie.run(1.7, (t) => this.mist.blow(land.name, t)); this.movie.run(1.1, (t) => { land.mesh.scale.y = mix(0.45, 1, pop(t)); stuff.color.copy(dull).lerp(land.own, ease(t * 1.6)); }, { wait: 0.25 }); }
    if (one) this.movie.run(0.9, (t) => one.scale.setScalar(Math.max(0.001, pop(t) * size)), { wait: fresh ? 0.6 : 0 });
    this.movie.run(0.1, () => {}, { wait: fresh ? 0.7 : 0.1, done: () => { this.sparks.burst(new THREE.Vector3(x, 0.5, z), { many: 26, colour: 0xffe2a8, fast: 1.2, up: 1.4, size: 0.07, over: 0.9, fall: 2.4 }); hear?.(fresh); } });
    this.movie.run(1.1, (t) => this.lamps.get(decade)?.userData.light(Math.max(ease(t), this.lit.has(decade) ? 1 : 0)), { wait: 0.9 }); this.lit.add(decade);
    this.say(land);
  }
  readonly lit = new Set<number>();
  /** A friend's flag, where they have been. */
  flagsOf(who: string, where: string[]) {
    const old = this.flags.get(who); if (old) { this.group.remove(...old); this.flags.delete(who); return; }
    const all = where.flatMap((name, i) => { const land = this.lands.get(name); if (!land) return []; const spot = land.spots[Math.min(land.spots.length - 1, 1 + land.toys)] ?? land.spots[0]!, cloth = matt(coats[who]!, { rough: 0.6 }), one = group(rod(0.014, 0.014, 0.74, matt(hue.cream), [0, 0.37, 0], undefined, 8), box(0.27, 0.17, 0.014, cloth, [0.14, 0.64, 0], undefined, 0.004), ball(0.024, matt(hue.brass), [0, 0.75, 0])); one.position.set(spot[0] + 0.03, 0.18, -spot[1]); one.scale.setScalar(0.001); one.traverse((part) => { part.raycast = () => {}; part.renderOrder = 7; }); const shine = glow(coats[who]!, 0.8, 0.4); shine.position.y = 0.6; one.add(shine); this.movie.run(0.6, (t) => one.scale.setScalar(Math.max(0.001, pop(t) * 0.92)), { wait: i * 0.05 }); this.group.add(one); return [one]; }); this.flags.set(who, all);
  }
  spotOf(name: string): [number, number, number] | undefined { const land = this.lands.get(name); return land && [land.middle[0], 0, land.middle[1]]; }
  private say(land?: Land) { this.name.visible = !!land; if (!land) return; this.name.userData.say(land.name); this.name.position.set(land.middle[0], 0.25 + this.large(land) * 1.15, land.middle[1]); }
  point(hit?: Hit) { const land = hit && this.lands.get(hit.id); this.lift = land; this.say(land); }
  press(hit?: Hit) { this.onpick?.(hit?.id); }
  tick(seconds: number, clock: number) {
    this.movie.tick(seconds); this.mist.tick(seconds, clock); this.sparks.tick(seconds);
    for (const land of this.lands.values()) { const up = land === this.lift ? 0.05 : 0; if (land.mesh.position.y !== up) land.mesh.position.y = Math.abs(land.mesh.position.y - up) < 0.002 ? up : mix(land.mesh.position.y, up, Math.min(1, seconds * 12)); }
    const spin = this.plane.getObjectByName('spin'); if (spin) spin.rotation.z = clock * 26; if (this.plane.visible) this.plane.position.y += Math.sin(clock * 1.6) * 0.0006;
    for (const one of this.boats) { one.at = (one.at + seconds * 0.012) % 1; const p = one.path.getPointAt(one.at), way = one.path.getTangentAt(one.at); one.boat.position.set(p.x, 0.09 + Math.sin(clock * 1.5 + one.at * 9) * 0.015, p.z); one.boat.rotation.set(Math.sin(clock * 1.2) * 0.05, Math.atan2(-way.z, way.x), Math.sin(clock * 1.7) * 0.04); }
  }
  private makePlane() {
    const red = matt(hue.red, { rough: 0.45 }), cream = matt(hue.cream), body = put(new THREE.LatheGeometry(new THREE.SplineCurve([[0.001, -0.42], [0.035, -0.38], [0.09, 0], [0.1, 0.2], [0.07, 0.32], [0.001, 0.35]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(20), 20).rotateX(Math.PI / 2), red);
    const spin = group(box(0.34, 0.03, 0.012, cream, [0, 0, 0.37], undefined, 0.004)); spin.name = 'spin';
    const one = group(body, box(0.98, 0.022, 0.2, cream, [0, 0.13, 0.1], undefined, 0.01), box(0.86, 0.022, 0.18, cream, [0, -0.07, 0.1], undefined, 0.01), ...[-0.3, 0.3].map((x) => rod(0.01, 0.01, 0.2, matt(hue.bark), [x, 0.03, 0.1], undefined, 6)), box(0.32, 0.018, 0.11, cream, [0, 0.02, -0.36], undefined, 0.008), box(0.018, 0.16, 0.12, red, [0, 0.1, -0.36], undefined, 0.008), ball(0.055, matt(0xe9b796), [0, 0.12, -0.04]), spin); one.scale.setScalar(0.72); one.traverse((part) => { part.raycast = () => {}; }); return one;
  }
  /** Where something can stand on it, the roomiest place first. */
  private spots(rings: number[][]): [number, number, number][] {
    const [a, b, c, d] = bounds(rings), step = clamp(Math.min(c - a, d - b) / 9, 0.02, 0.22), all: [number, number, number][] = [], edge = rings.flatMap((ring) => Array.from({ length: ring.length / 2 }, (_, i) => [ring[2 * i]!, ring[2 * i + 1]!, ring[(2 * i + 2) % ring.length]!, ring[(2 * i + 3) % ring.length]!] as const));
    for (let x = a; x <= c; x += step) for (let y = b; y <= d; y += step) if (inside(rings, x, y)) { let near = 9; for (const [p, q, s, t] of edge) { const u = s - p, v = t - q, k = clamp(((x - p) * u + (y - q) * v) / (u * u + v * v || 1)); near = Math.min(near, Math.hypot(x - p - k * u, y - q - k * v)); } all.push([x, y, near]); }
    all.sort((one, two) => two[2] - one[2]); const kept: typeof all = []; for (const one of all) if (kept.every((two) => Math.hypot(one[0] - two[0], one[1] - two[1]) > 0.62)) { kept.push(one); if (kept.length > 8) break; }
    return kept.length ? kept : [[(a + c) / 2, (b + d) / 2, 0.05]];
  }
}
const bounds = (rings: number[][]) => { const x = rings.flatMap((ring) => ring.filter((_, i) => !(i % 2))), y = rings.flatMap((ring) => ring.filter((_, i) => i % 2)); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] as const; };
function inside(rings: number[][], x: number, y: number) { let is = false; for (const ring of rings) for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) { const a = ring[i]!, b = ring[i + 1]!, c = ring[j]!, d = ring[j + 1]!; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) is = !is; } return is; }
