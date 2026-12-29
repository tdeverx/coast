/** The copper pot, what is in it, the fire under it and the spoon. What is in it is drawn by one shader that knows how fast it turns, how hot it is and where something fell in. */
import * as THREE from 'three';
import { crumbs, finer, lathe, merged, mix, place, rounded, soft, strokes, textureOf, canvasOf, wood } from './make';

/** Its opening, and how high what is in it stands. */
export const mouth = 0.76, rim = 1.02, level = 0.8;

const surface = {
  vertexShader: `uniform float time, spin, heat, fill; uniform vec4 rings[4]; varying vec2 at; varying vec3 seen; varying float high;
    float raised(vec2 p) { float r = length(p), h = -min(abs(spin) * 0.034, 0.2) * (1.0 - r * r) + min(abs(spin) * 0.012, 0.06) * r * r;
      for (int i = 0; i < 4; i++) { float t = time - rings[i].z; if (t > 0.0 && t < 2.5) { float d = distance(p, rings[i].xy); h += rings[i].w * 0.09 * sin(d * 26.0 - t * 15.0) * exp(-t * 2.4) * smoothstep(t * 0.75 + 0.12, t * 0.75, d); } }
      return h + heat * heat * 0.035 * (sin(p.x * 11.0 + time * 9.0) * sin(p.y * 13.0 - time * 8.0)); }
    void main() { at = position.xy; high = raised(at); vec3 p = vec3(position.xy, high); vec4 there = modelViewMatrix * vec4(p, 1.0); seen = there.xyz; gl_Position = projectionMatrix * there; }`,
  fragmentShader: `uniform float time, spin, heat, turned, odd, foam, dimmed; uniform vec3 a, b, c; varying vec2 at; varying vec3 seen; varying float high;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float cloud(vec2 p) { return soft(p) * 0.55 + soft(p * 2.1 + 7.3) * 0.28 + soft(p * 4.3 + 1.7) * 0.17; }
    mat2 by(float t) { return mat2(cos(t), -sin(t), sin(t), cos(t)); }
    vec3 marbled(vec2 q, out float one) { one = cloud(q * 3.1 + vec2(time * 0.04, 3.0)); float two = cloud(q * 4.6 + vec2(9.0, -time * 0.05) + one * 1.4); return mix(mix(a, b, smoothstep(0.42, 0.62, one)), c, smoothstep(0.52, 0.68, two) * 0.85); }
    void main() {
      // The middle turns faster than the side. Two of them take turns, so it never winds up into thin rings.
      float r = length(at), whole = 6.0, first = mod(turned, whole), other = mod(turned + whole * 0.5, whole), share = abs(first / whole * 2.0 - 1.0); share = smoothstep(0.2, 0.8, share);
      vec2 p = by(-turned * 0.55) * at; float wind = clamp(-spin * 0.3, -1.6, 1.6), most = 1.05 - r;
      vec2 q = by(-(first - whole * 0.5 + wind) * most) * p, q2 = by(-(other - whole * 0.5 + wind) * most) * p + 5.0; float one, uno; vec3 body = mix(marbled(q, one), marbled(q2, uno), share); one = mix(one, uno, share); q = p;
      vec3 n = normalize(cross(dFdx(seen), dFdy(seen))); vec3 v = normalize(-seen); vec3 lamp = normalize((viewMatrix * vec4(-0.5, 1.0, 0.25, 0.0)).xyz); vec3 half_ = normalize(lamp + v);
      vec3 light = body * (0.32 + 0.75 * max(dot(n, lamp), 0.0)) + body * heat * 0.35;
      float shine = pow(max(dot(n, half_), 0.0), 90.0) * 0.9 + 0.2 * pow(1.0 - max(dot(n, v), 0.0), 3.0); light += shine;
      // Froth gathers at the side, and in the middle once it turns fast.
      float froth = cloud(q * 13.0 + 2.0) + 0.35 * soft(q * 40.0); float much = foam * (smoothstep(0.75, 1.0, r) + 0.7 * smoothstep(0.32, 0.0, r) * min(abs(spin) * 0.2, 1.0)) + heat * 0.22; light = mix(light, mix(body, vec3(1.0, 0.95, 0.85), 0.75) * 0.85, smoothstep(0.9, 1.05, froth * 0.75 + much * 0.62));
      // Something is in it: a sheen that could be gold and could be poison.
      float veil = smoothstep(0.5, 0.75, cloud(q * 2.4 - time * 0.35)); vec3 sheen = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.6) + one * 1.6 + time * 0.25)); light += odd * veil * sheen * 0.75;
      vec2 cell = floor(q * 34.0); float star = step(0.965, hash(cell)) * smoothstep(0.42, 0.0, length(fract(q * 34.0) - 0.5)) * pow(0.5 + 0.5 * sin(time * 7.0 + hash(cell + 3.0) * 40.0), 4.0); light += odd * star * vec3(2.4, 2.2, 1.7);
      light *= mix(0.45, 1.0, smoothstep(1.0, 0.86, r)) * dimmed; gl_FragColor = vec4(light, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function pot() {
  const all = new THREE.Group(), copper = new THREE.MeshPhysicalMaterial({ color: '#d5784a', metalness: 1, roughness: 0.26, bumpMap: strokes(), bumpScale: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.2 }), tin = new THREE.MeshStandardMaterial({ color: '#8d7466', metalness: 1, roughness: 0.42 }), brass = new THREE.MeshStandardMaterial({ color: '#dcae52', metalness: 1, roughness: 0.22 }), iron = new THREE.MeshStandardMaterial({ color: '#1b1b20', metalness: 0.7, roughness: 0.55 });
  /** What tips over: the pot itself, round the lip on its right. */
  const body = new THREE.Group(); all.add(body);
  body.add(new THREE.Mesh(lathe(finer(rounded([[0, 0.2], [0.5, 0.2, 0.12], [0.86, 0.52, 0.3], [0.79, 0.93, 0.08], [0.87, rim, 0.02], [0.85, rim + 0.025, 0.012], [0.78, 0.96]], 12), 0.025), 144), copper), new THREE.Mesh(lathe(finer(rounded([[0.785, 0.965], [0.74, 0.9, 0.05], [0.8, 0.52, 0.28], [0.46, 0.25, 0.1], [0, 0.25]], 10), 0.03), 96), tin));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.865, 0.016, 12, 120), brass); ring.rotation.x = Math.PI / 2; ring.position.y = rim + 0.01; body.add(ring);
  for (const side of [-1, 1]) { const curve = new THREE.CatmullRomCurve3([[0.82, 0.8, -0.2], [0.98, 0.83, -0.18], [1.05, 0.85, 0], [0.98, 0.83, 0.18], [0.82, 0.8, 0.2]].map(([x, y, z]) => new THREE.Vector3(side * x!, y!, z!))); body.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.032, 14), brass)); for (const z of [-0.2, 0.2]) { const stud = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), brass); stud.position.set(side * 0.83, 0.8, z); stud.scale.x = 0.6; body.add(stud); } }
  const uniforms = { time: { value: 0 }, spin: { value: 0 }, heat: { value: 0 }, fill: { value: 1 }, turned: { value: 0 }, odd: { value: 0 }, foam: { value: 0 }, dimmed: { value: 1 }, a: { value: new THREE.Color('#1d4d57') }, b: { value: new THREE.Color('#2f7078') }, c: { value: new THREE.Color('#5d9da0') }, rings: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -9, 0)) } };
  const inside = new THREE.Group(), drink = new THREE.Mesh(new THREE.RingGeometry(0.0001, 1, 96, 30), new THREE.ShaderMaterial({ ...surface, uniforms, side: THREE.DoubleSide })); drink.rotation.x = -Math.PI / 2; drink.scale.set(0.765, 0.765, 1); inside.add(drink); inside.position.y = level; body.add(inside);
  // The fire: flames in a ring under it, on an iron stand.
  const stand = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.026, 10, 80), iron); stand.rotation.x = Math.PI / 2; stand.position.y = 0.2; all.add(stand);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.24, 10), iron); leg.position.set(Math.cos(a) * 0.66, 0.1, Math.sin(a) * 0.66); leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); all.add(leg); }
  const fire = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { time: uniforms.time, heat: uniforms.heat }, vertexShader: 'varying vec2 at; varying float who; void main() { at = uv; who = float(gl_InstanceID); vec4 p = instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * p; }', fragmentShader: 'varying vec2 at; varying float who; uniform float time; uniform float heat; void main() { float lean = sin(time * 7.0 + who * 2.1 + at.y * 4.0) * 0.16 * at.y; float d = abs(at.x - 0.5 + lean) * 2.0; float wide = 0.75 * pow(1.0 - at.y, 0.7) * smoothstep(-0.05, 0.25, at.y); float a = smoothstep(wide, wide * 0.25, d) * (1.0 - at.y * 0.5); vec3 c = mix(vec3(0.12, 0.35, 1.0), vec3(1.0, 0.5, 0.12), smoothstep(0.05, 0.45, at.y + heat * 0.35)); gl_FragColor = vec4(c * a * (0.75 + 0.5 * heat), a); }' }), 22); fire.position.y = 0.0; all.add(fire); const spot = new THREE.Object3D();
  /** Hotter, so they reach up further. */
  const burn = (heat: number, time: number) => { for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, tall = (0.17 + heat * 0.2) * (0.8 + 0.25 * Math.sin(time * 11 + i * 1.7)); spot.position.set(Math.cos(a) * 0.4, 0.02 + tall / 2, Math.sin(a) * 0.4); spot.scale.set(0.13, tall, 1); spot.rotation.y = -a + Math.PI / 2; spot.updateMatrix(); fire.setMatrixAt(i, spot.matrix); } fire.instanceMatrix.needsUpdate = true; };
  all.traverse((one) => { if (one instanceof THREE.Mesh && one !== drink && one !== fire) one.castShadow = one.receiveShadow = true; });
  let last = 0; const splash = (x: number, z: number, hard: number, time: number) => uniforms.rings.value[last++ % 4]!.set(x / 0.765, -z / 0.765, time, hard);
  return { all, body, inside, uniforms, burn, splash };
}

/** Of wood, with its bowl at the bottom. Where it stands is where its bowl is. */
export function spoon() {
  const all = new THREE.Group(), skin = soft({ color: '#c08a55', roughness: 0.62, bumpMap: wood(), bumpScale: 0.8, through: 0.04 }), curve = new THREE.CatmullRomCurve3([[0, 0.02, 0], [0.04, 0.25, 0], [0.22, 0.85, 0], [0.42, 1.5, 0]].map(([x, y, z]) => new THREE.Vector3(x!, y!, z!)));
  const handle = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.036, 16), skin), end = new THREE.Mesh(new THREE.SphereGeometry(0.052, 24, 16), skin), bowl = new THREE.Mesh(lathe(finer(rounded([[0, -0.07], [0.11, -0.05, 0.06], [0.15, 0.03, 0.02], [0.13, 0.03], [0.09, -0.02, 0.05], [0, -0.03]], 8), 0.02), 48), skin); end.position.set(0.42, 1.5, 0); bowl.scale.set(1.2, 1, 0.9);
  all.add(handle, end, bowl); handle.castShadow = end.castShadow = true; return all;
}
/** A cork that fits every bottle. */
export function cork(mouthOf: number) { const one = new THREE.Mesh(lathe(finer(rounded([[0, -0.17], [mouthOf * 0.84, -0.17, 0.01], [mouthOf * 0.92, 0, 0.01], [mouthOf * 1.4, 0.03, 0.03], [mouthOf * 1.34, 0.13, 0.035], [0, 0.15]], 7), 0.015), 56), soft({ color: '#c79a66', roughness: 0.88, bumpMap: crumbs(), bumpScale: 1.2, through: 0.06 })); one.castShadow = true; return one; }
/** Two eyes, for a bottle that looks back. */
export function eyes(wide: number, colour: THREE.ColorRepresentation) {
  const all = new THREE.Group(), white = new THREE.MeshPhysicalMaterial({ color: '#f7f2e6', roughness: 0.12, clearcoat: 1 }), black = new THREE.MeshBasicMaterial({ color: '#07060a' }), iris = new THREE.MeshPhysicalMaterial({ color: mix(colour, '#fff', 0.2), roughness: 0.2, clearcoat: 1 }), balls: THREE.Group[] = [];
  for (const side of [-1, 1]) { const ball = new THREE.Group(), r = wide * (side > 0 ? 0.3 : 0.36); ball.add(new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), white)); const ring = new THREE.Mesh(new THREE.SphereGeometry(r * 1.015, 32, 16, 0, Math.PI * 2, 0, 0.62), iris), hole = new THREE.Mesh(new THREE.SphereGeometry(r * 1.03, 24, 12, 0, Math.PI * 2, 0, 0.32), black); ring.rotation.x = hole.rotation.x = Math.PI / 2; ball.add(ring, hole); ball.position.set(side * wide * 0.4, side * wide * 0.03, wide * 0.92); balls.push(ball); all.add(ball); }
  return { all, look(at: THREE.Vector3) { for (const ball of balls) ball.lookAt(at); }, blink(share: number) { for (const ball of balls) ball.scale.y = Math.max(0.05, 1 - share); } };
}
/** A gold coin, for luck. */
export const coin = () => new THREE.Mesh(merged([{ shape: new THREE.CylinderGeometry(0.11, 0.11, 0.022, 48) }, { shape: new THREE.TorusGeometry(0.102, 0.013, 10, 48), at: place(0, 0.004, 0, Math.PI / 2) }]), new THREE.MeshStandardMaterial({ color: '#ffbe45', metalness: 0.45, roughness: 0.3 }));
export const puff = () => { const { canvas, on } = canvasOf(128), g = on.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); on.fillStyle = g; on.fillRect(0, 0, 128, 128); return textureOf(canvas, true); };
