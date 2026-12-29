// The one stage all four games stand on: sky, sea, light, camera, what is pointed at, and what moves. A game only builds what stands in the water.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type Weather = {
  /** The sky from the top down to the water, and the light of the sun or moon. */
  top: number; middle: number; low: number; sun: number; from: [number, number, number]; strong: number;
  /** What the shaded side of everything gets, from above and from below. */
  above: number; below: number; fill: number;
  deep: number; shallow: number; haze: [near: number, far: number]; waves: number; stars: number; /** How large the sun or moon is, 0 is none, and where it stands when that is not where the light is from. */ disc: number; moon?: [number, number, number];
};
export type View = { at: [number, number, number]; far: number; /** In degrees: how far down it looks, and from which side. */ down: number; side: number; near?: number; most?: number; turn?: number; roam?: number };
export type Hit = { id: string; point: THREE.Vector3 };
export interface Place {
  group: THREE.Group; weather: Weather; view: View;
  /** What can be pointed at. Each has an `id` in its `userData`, or in that of something it stands in. */
  touch: () => THREE.Object3D[];
  tick(seconds: number, clock: number): void;
  /** How far the daylight goes down, from 0 to 1. */
  dims?: () => number;
  point?(hit?: Hit): void; press?(hit?: Hit): void;
  /** Where the land is, so the water is shallow round it: x and z, and how far it reaches. */
  shore?: { draw(pen: CanvasRenderingContext2D): void; size: number };
}

export const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
/** Comes a little too far and settles. */
export const pop = (t: number) => { const x = clamp(t); return x === 0 ? 0 : x === 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(9 * x); };
/** The same numbers every time, so the world is the same for everyone. */
export function dice(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Things that take a while. */
export class Movie {
  private going: { at: number; over: number; step: (t: number) => void; done?: () => void }[] = [];
  run(over: number, step: (t: number) => void, { wait = 0, done }: { wait?: number; done?: () => void } = {}) {
    if (calm) { step(1); done?.(); return; }
    if (!wait) step(0);
    this.going.push({ at: -wait, over, step, done });
  }
  tick(seconds: number) {
    for (const one of [...this.going]) {
      one.at += seconds;
      if (one.at < 0) continue;
      one.step(Math.min(1, one.at / one.over));
      if (one.at >= one.over) { this.going.splice(this.going.indexOf(one), 1); one.done?.(); }
    }
  }
}

const noise = /* glsl */ `
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }`;
const paint = (hex: number) => new THREE.Color(hex);

function sky() {
  const uniforms = { top: { value: paint(0) }, middle: { value: paint(0) }, low: { value: paint(0) }, sun: { value: paint(0) }, stars: { value: 0 }, disc: { value: 0 }, moon: { value: new THREE.Vector3(0, 1, 0) }, clock: { value: 0 }, day: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 24), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 way; void main(){ way=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top,middle,low,sun,moon; uniform float stars,disc,clock,day; varying vec3 way; ${noise}
      void main(){ vec3 d=normalize(way); float h=max(d.y,0.);
        vec3 c=mix(low,middle,smoothstep(0.,.16,h)); c=mix(c,top,smoothstep(.1,.62,h));
        float near=dot(d,normalize(moon)); c+=sun*(pow(max(near,0.),9.)*.1+pow(max(near,0.),120.)*.3);
        float cloud=fbm(vec2(atan(d.x,-d.z)*3.2+clock*.004,h*13.)); c=mix(c,mix(low,sun,.35),smoothstep(.5,.8,cloud)*smoothstep(.0,.07,h)*smoothstep(.55,.12,h)*.5);
        c=mix(low,c,smoothstep(0.,.06,h));
        if(disc>0.){ float edge=1.-disc*disc*.5; c=mix(c,sun*1.25,smoothstep(edge-.00025,edge+.00025,near)); }
        vec2 g=vec2(atan(d.x,-d.z)*70.,d.y*80.); float s=hash(floor(g)); vec2 q=fract(g)-.5; c+=stars*step(.975,s)*smoothstep(.16,.0,length(q))*(.5+.5*sin(clock*1.3+s*400.))*smoothstep(.08,.3,h);
        gl_FragColor=vec4(c*day,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return { mesh, uniforms };
}

function sea() {
  const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); none.needsUpdate = true;
  const uniforms = { deep: { value: paint(0) }, shallow: { value: paint(0) }, top: { value: paint(0) }, low: { value: paint(0) }, middle: { value: paint(0) }, sun: { value: paint(0) }, moon: { value: new THREE.Vector3(0, 1, 0) }, clock: { value: 0 }, waves: { value: 1 }, near: { value: 40 }, far: { value: 120 }, shore: { value: none as THREE.Texture }, size: { value: 1 }, strong: { value: 1 }, day: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(260, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 at; void main(){ vec4 w=modelMatrix*vec4(position,1.); at=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 deep,shallow,top,middle,low,sun,moon; uniform float clock,waves,near,far,size,strong,day; uniform sampler2D shore; varying vec3 at; ${noise}
      float high(vec2 p){ return fbm(p*.55+vec2(clock*.09,clock*.05))+.55*noise(p*2.3-vec2(clock*.22,clock*.16))+.22*noise(p*6.1+vec2(clock*.4,-clock*.31)); }
      void main(){ vec2 p=at.xz; float away=length(cameraPosition-at); vec2 e=vec2(.05+away*.0012,0.); float h=high(p);
        vec3 n=normalize(vec3((h-high(p+e.xy))/e.x*.16*waves,1.,(h-high(p+e.yx))/e.x*.16*waves)); n=normalize(mix(n,vec3(0,1,0),smoothstep(25.,110.,away)));
        vec3 eye=normalize(cameraPosition-at), r=reflect(-eye,n); r.y=abs(r.y);
        vec3 air=mix(low,middle,smoothstep(0.,.2,r.y)); air=mix(air,top,smoothstep(.15,.7,r.y));
        float land=0.; vec2 q=p/size+.5; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) land=texture2D(shore,vec2(q.x,1.-q.y)).r;
        vec3 body=mix(deep,shallow,clamp(land*1.1,0.,1.)*.8); body*=.82+.32*h;
        float bare=.03+.75*pow(1.-max(dot(eye,n),0.),4.); vec3 c=mix(body,air,clamp(bare,0.,.8));
        vec3 l=normalize(moon); c+=sun*strong*(pow(max(dot(r,l),0.),220.)*1.5+pow(max(dot(r,l),0.),24.)*.1);
        float ring=sin(land*26.-clock*1.1+h*3.); c=mix(c,vec3(.92,.97,1.)*mix(.55,1.,strong*.4),smoothstep(.86,1.,ring)*smoothstep(.34,.62,land)*(1.-smoothstep(.93,1.,land))*.34);
        c=mix(c,low,smoothstep(near,far,away));
        gl_FragColor=vec4(c*day,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  return { mesh, uniforms, none };
}

/** The land as a soft blot, so the water knows how near it is. */
function blot({ draw, size }: NonNullable<Place['shore']>) {
  const n = 512, canvas = document.createElement('canvas'); canvas.width = canvas.height = n;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.fillStyle = '#000'; pen.fillRect(0, 0, n, n); pen.fillStyle = pen.strokeStyle = '#fff'; pen.translate(n / 2, n / 2); pen.scale(n / size, n / size); draw(pen);
  const from = pen.getImageData(0, 0, n, n).data; let a = new Float32Array(n * n), b = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) a[i] = from[i * 4]!;
  const reach = Math.round(n * 0.011), wide = 2 * reach + 1;
  for (let round = 0; round < 3; round++) for (const [step, line] of [[1, n], [n, 1]] as const) {
    for (let i = 0; i < n; i++) { let sum = 0; const o = i * line; for (let k = -reach; k <= reach; k++) sum += a[o + clamp(k, 0, n - 1) * step]!; for (let k = 0; k < n; k++) { b[o + k * step] = sum / wide; sum += a[o + Math.min(n - 1, k + reach + 1) * step]! - a[o + Math.max(0, k - reach) * step]!; } }
    [a, b] = [b, a];
  }
  const out = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const flip = (n - 1 - Math.floor(i / n)) * n + (i % n); out[i * 4] = a[flip]!; out[i * 4 + 3] = 255; }
  const texture = new THREE.DataTexture(out, n, n); texture.magFilter = texture.minFilter = THREE.LinearFilter; texture.needsUpdate = true;
  return texture;
}

export class World {
  readonly renderer: THREE.WebGLRenderer; readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 700); readonly scene = new THREE.Scene();
  place?: Place;
  /** Something has moved, so glass over it should look again. */
  onframe?: () => void;
  private sky = sky(); private sea = sea(); private sun = new THREE.DirectionalLight(); private round = new THREE.HemisphereLight();
  private clock = 0; private last = 0; private frame = 0; private size = { x: 1, y: 1 }; private aside = 0; private shores = new Map<Place, THREE.Texture>();
  /** Where the camera is, and where it is going. */
  private now = { x: 0, y: 0, z: 0, far: 20, down: 30, side: 0 }; private goal = { ...this.now };
  private hand?: { x: number; y: number; moved: number; side: number; down: number; at: [number, number] }; private pointer?: { x: number; y: number }; private over?: string; private look = false;
  private shade = 1; private next?: () => void; private pace = 3.2; private node?: HTMLElement; private touched = 0;

  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const room = new THREE.PMREMGenerator(r); this.scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.22; room.dispose();
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sky.mesh, this.sea.mesh, this.sun, this.sun.target, this.round);
  }

  /** Stands in an element as large as the screen. Gives back what clears it up. */
  readonly draw = (node: HTMLElement) => {
    const canvas = this.renderer.domElement; canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; node.append(canvas); this.node = node;
    const fit = () => { const x = node.clientWidth || 1, y = node.clientHeight || 1; this.size = { x, y }; this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.renderer.setSize(x, y, false); this.frameUp(); };
    const see = new ResizeObserver(fit); see.observe(node); fit();
    const at = (event: PointerEvent) => { const box = node.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
    const down = (event: PointerEvent) => { if (event.button) return; node.setPointerCapture(event.pointerId); this.hand = { ...at(event), moved: 0, side: this.goal.side, down: this.goal.down, at: [this.goal.x, this.goal.z] }; };
    const move = (event: PointerEvent) => {
      this.pointer = at(event); this.look = true; const hand = this.hand, view = this.place?.view; if (!hand || !view) return;
      const x = this.pointer.x - hand.x, y = this.pointer.y - hand.y; hand.moved = Math.max(hand.moved, Math.hypot(x, y)); if (hand.moved < 5) return; this.touched = this.clock; this.pace = 9;
      if (view.roam) { const step = this.goal.far / this.size.y * 0.62; this.goal.x = clamp(hand.at[0] - x * step, view.at[0] - view.roam, view.at[0] + view.roam); this.goal.z = clamp(hand.at[1] - y * step * 1.3, view.at[2] - view.roam * 0.4, view.at[2] + view.roam * 0.4); }
      else { const turn = view.turn ?? 40; this.goal.side = clamp(hand.side - x * 0.22, view.side - turn, view.side + turn); this.goal.down = clamp(hand.down + y * 0.14, Math.max(4, view.down - 14), view.down + 24); }
    };
    const up = (event: PointerEvent) => { const hand = this.hand; this.hand = undefined; if (!hand || hand.moved >= 5) return; this.pointer = at(event); this.place?.press?.(this.hit()); };
    const leave = () => { this.pointer = undefined; this.look = true; };
    const wheel = (event: WheelEvent) => { event.preventDefault(); const view = this.place?.view; if (!view) return; this.touched = this.clock; this.pace = 9; this.goal.far = clamp(this.goal.far * Math.exp(clamp(event.deltaY, -60, 60) * 0.0025), view.near ?? view.far * 0.4, view.most ?? view.far * 1.15); };
    node.addEventListener('pointerdown', down); node.addEventListener('pointermove', move); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', () => (this.hand = undefined)); node.addEventListener('pointerleave', leave); node.addEventListener('wheel', wheel, { passive: false });
    this.last = performance.now(); this.frame = requestAnimationFrame(this.step);
    return () => { cancelAnimationFrame(this.frame); see.disconnect(); canvas.remove(); };
  };

  /** Another place. It goes dark for a moment, and the camera comes down to it. */
  go(place: Place) {
    const change = () => {
      if (this.place) this.scene.remove(this.place.group);
      this.place = place; this.scene.add(place.group);
      const w = place.weather, from = new THREE.Vector3(...w.from).normalize(), s = this.sky.uniforms, u = this.sea.uniforms;
      for (const [name, hex] of [['top', w.top], ['middle', w.middle], ['low', w.low], ['sun', w.sun]] as const) { s[name].value.set(hex); u[name].value.set(hex); }
      const moon = w.moon ? new THREE.Vector3(...w.moon) : from; s.moon.value.copy(moon); u.moon.value.copy(moon); s.stars.value = w.stars; s.disc.value = w.disc; u.deep.value.set(w.deep); u.shallow.value.set(w.shallow); u.waves.value = w.waves; u.near.value = w.haze[0]; u.far.value = w.haze[1]; u.strong.value = w.strong / 3;
      if (place.shore && !this.shores.has(place)) this.shores.set(place, blot(place.shore));
      u.shore.value = this.shores.get(place) ?? this.sea.none; u.size.value = place.shore?.size ?? 1;
      this.scene.fog = new THREE.Fog(w.low, w.haze[0], w.haze[1]);
      this.sun.color.set(w.sun); this.sun.intensity = w.strong; this.round.color.set(w.above); this.round.groundColor.set(w.below); this.round.intensity = w.fill;
      const v = place.view, reach = v.far * 0.62, c = this.sun.shadow.camera; this.sun.target.position.set(...v.at); this.sun.position.set(...v.at).addScaledVector(from, 50); c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 1; c.far = 110; c.updateProjectionMatrix();
      this.goal = { x: v.at[0], y: v.at[1], z: v.at[2], far: v.far, down: v.down, side: v.side }; this.now = { ...this.goal, far: this.goal.far * 1.22, down: v.down + 7 }; this.pace = 1.6; this.over = undefined; this.look = true;
    };
    if (!this.place || calm) { change(); this.shade = this.place && !calm ? 0 : 1; } else this.next = change;
  }
  /** The camera goes and looks at something, unless someone has just moved it by hand. */
  see(view: Partial<Omit<View, 'at'>> & { at?: [number, number, number] }, always = false) {
    if (!always && this.clock - this.touched < 2) return;
    const { at, far, down, side } = view; this.pace = 2.4;
    if (at) Object.assign(this.goal, { x: at[0], y: at[1], z: at[2] }); if (far) this.goal.far = far; if (down !== undefined) this.goal.down = down; if (side !== undefined) this.goal.side = side;
  }
  home(always = false) { if (this.place) this.see(this.place.view, always); }
  /** How much of the side is there, so what is shown stands in what is left. */
  room(px: number) { this.aside = px; this.frameUp(); }
  private wide = 1;
  /** Where something is on the screen. */
  spot(point: THREE.Vector3) { const p = point.clone().project(this.camera); return { x: (p.x + 1) / 2 * this.size.x, y: (1 - p.y) / 2 * this.size.y }; }

  /** A narrow screen steps back until as much fits on it. */
  private fits(far: number) { const wide = (this.size.x - this.aside) / this.size.y; return far * Math.max(1, Math.min(3.4, 1.6 / wide)); }
  private frameUp() { const { x, y } = this.size; this.camera.aspect = x / y; if (this.aside) this.camera.setViewOffset(x, y, this.aside / 2, 0, x, y); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); }
  private hit(): Hit | undefined {
    if (!this.pointer || !this.place) return;
    const caster = new THREE.Raycaster(); caster.setFromCamera(new THREE.Vector2(this.pointer.x / this.size.x * 2 - 1, 1 - this.pointer.y / this.size.y * 2), this.camera);
    for (const { object, point } of caster.intersectObjects(this.place.touch(), true)) for (let one: THREE.Object3D | null = object; one; one = one.parent) if (one.userData.id) return { id: one.userData.id, point };
  }
  private step = (time: number) => {
    this.frame = requestAnimationFrame(this.step);
    if (document.hidden) { this.last = time; return; }
    const seconds = Math.min(0.05, (time - this.last) / 1000); this.last = time; this.clock += seconds;
    if (this.next) { this.shade -= seconds * 4.5; if (this.shade <= 0) { this.shade = 0; this.next(); this.next = undefined; } } else this.shade = Math.min(1, this.shade + seconds * 1.7);
    this.renderer.toneMappingExposure = 1.05 * ease(this.shade);
    const t = 1 - Math.exp(-this.pace * seconds); for (const key of ['x', 'y', 'z', 'far', 'down', 'side'] as const) this.now[key] = calm ? this.goal[key] : mix(this.now[key], this.goal[key], t);
    const { x, y, z, far, down, side } = this.now, away = (this.wide = calm ? this.fits(1) : mix(this.wide, this.fits(1), Math.min(1, seconds * 6)), far * this.wide), a = down * Math.PI / 180, b = side * Math.PI / 180;
    this.camera.position.set(x + away * Math.cos(a) * Math.sin(b), y + away * Math.sin(a), z + away * Math.cos(a) * Math.cos(b)); this.camera.lookAt(x, y, z); this.camera.updateMatrixWorld();
    const beat = calm ? 0 : this.clock; this.sky.uniforms.clock.value = beat; this.sea.uniforms.clock.value = beat; this.sky.mesh.position.copy(this.camera.position);
    // Stepping back on a narrow screen puts nothing further into the haze.
    if (this.place && this.scene.fog instanceof THREE.Fog) { const [near, end] = this.place.weather.haze; this.sea.uniforms.near.value = this.scene.fog.near = near * this.wide; this.sea.uniforms.far.value = this.scene.fog.far = end * this.wide; }
    this.place?.tick(seconds, beat); if (this.place) { const day = 1 - 0.72 * (this.place.dims?.() ?? 0); this.sun.intensity = this.place.weather.strong * day; this.round.intensity = this.place.weather.fill * day; this.sea.uniforms.day.value = this.sky.uniforms.day.value = 0.35 + 0.65 * day; }
    if (this.look && !this.hand) { this.look = false; const hit = this.hit(); if (this.node) this.node.style.cursor = hit ? 'pointer' : 'grab'; if (hit || this.over) this.place?.point?.(hit); this.over = hit?.id; }
    this.renderer.render(this.scene, this.camera); this.onframe?.();
  };
}
