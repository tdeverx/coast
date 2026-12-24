// One stretch of sea, drawn live. A mood is where the sun is and how clear the air is, so going from one
// to another is the sun moving, never a cut. It needs no picture, which is why it can stand in for one.
export type Mood = {
  /** Where the sun is above the horizon. Below 0 it has not come up. */
  sun: number; across: number;
  top: string; mid: string; low: string; light: string;
  stars: number; cloud: number; fog: number;
  /** The lamp in the lighthouse, and how fast it looks round. */
  lamp: number; pace: number;
};
type Flat = { sun: number; across: number; stars: number; cloud: number; fog: number; lamp: number; top: number[]; mid: number[]; low: number[]; light: number[] };

const vertex = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';
const fragment = `precision highp float;
uniform vec2 size; uniform float t, sun, across, stars, cloud, fog, lamp, turn, tallness; uniform vec3 top, mid, low, light;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return v; }
/* p: x across, y above the horizon, both in heights of the picture. */
vec3 sky(vec2 p, float wide, bool real) {
  float y = max(p.y, 0.);
  vec3 c = mix(low, mid, smoothstep(0., .26, y)); c = mix(c, top, smoothstep(.16, .72, y));
  vec2 s = vec2(across * wide, sun); float d = length(p - s), up = smoothstep(-.2, .08, sun);
  c += light * (.34 * exp(-d * 3.4) + .5 * exp(-d * 11.)) * mix(.35, 1., up);
  /* The low band of light along the horizon, strongest under the sun. */
  c += light * .3 * exp(-y * 16.) * exp(-abs(p.x - s.x) * 1.5) * mix(.6, 1., up);
  float body = fbm(vec2(p.x * 1.3 + t * .006, y * 5.2) + 3.) , veil = smoothstep(.62 - cloud * .4, .95 - cloud * .3, body) * smoothstep(0., .1, y);
  vec3 lit = mix(mix(top, mid, .6) * .8, light, .34 * exp(-d * 2.2) + .1);
  if (real) { float disc = smoothstep(.0505, .048, d); c = mix(c, max(c, light * 1.08 + .14), disc); }
  c = mix(c, lit, veil * (.3 + cloud * .5));
  if (stars > .01) { vec2 g = p * 62., id = floor(g); float h = hash(id); vec2 o = vec2(hash(id + 3.), hash(id + 7.)) * .7 + .15; float dot_ = smoothstep(.11, .0, length(fract(g) - o)) * step(.93, h); c += dot_ * stars * (.45 + .55 * sin(t * (1. + h * 2.) + h * 90.)) * smoothstep(.04, .4, y) * (1. - veil); }
  return c;
}
void main() {
  vec2 uv = gl_FragCoord.xy / size; float wide = size.x / size.y, horizon = tallness; vec2 p = vec2(uv.x * wide, uv.y - horizon);
  vec2 rock = vec2(wide * .765, 0.), head = rock + vec2(0., .2); vec3 c;
  /* The beam goes round, so from here it swings side to side and flares as it passes. */
  float face = sin(turn), side = cos(turn); vec3 glow = mix(light, vec3(1., .9, .72), .8); float beam = 0.;
  vec2 q = p; float depth = 0.;
  if (p.y < 0.) { depth = -p.y / horizon; float wave = noise(vec2(p.x * (7. + 5. / (.12 + depth)), pow(depth, .5) * 46. - t * .5)) - .5, slow = noise(vec2(p.x * 3., depth * 11. - t * .22)) - .5; q = vec2(p.x + wave * .05 * (.3 + depth * 2.) + slow * .04, -p.y * 1.25 + abs(wave) * .1 * (.15 + depth)); }
  c = sky(q, wide, p.y >= 0.);
  { vec2 d = q - head; float along = d.x * sign(side), reach = max(abs(side), .05); float spread = (d.y + along * .02) / (.004 + max(along, 0.) * .085); beam = step(0., along) * exp(-spread * spread) * exp(-along * 1.5 / reach) * smoothstep(0., .3, reach); beam += exp(-length(d) * 34.) * .9 + exp(-length(d) * 7.) * .55 * pow(max(face, 0.), 6.); c += glow * beam * lamp * .8; }
  if (p.y < 0.) {
    vec3 deep = mix(top, low, .2) * .42; c = mix(c * .74, deep, clamp(depth * .62 + .06, 0., 1.));
    /* Light on the water: broken lines under the sun, thinner with distance. */
    float line = noise(vec2(p.x * 9. / (.25 + depth), pow(depth, .55) * 60. - t * .7)), column = exp(-pow((p.x - across * wide) / (.05 + depth * .34), 2.));
    c += light * smoothstep(.6, .86, line) * column * .55 * smoothstep(-.12, .1, sun) * (1. - depth * .5) * (1. - fog * .7);
    float path = exp(-pow((p.x - head.x) / (.012 + depth * .1), 2.)); c += glow * smoothstep(.55, .85, line) * path * lamp * (.2 + .8 * pow(max(face, 0.), 4.)) * .7;
  }
  float air = fog * (.55 + .6 * fbm(vec2(p.x * 1.5 - t * .02, p.y * 3.4 + t * .008))); vec3 haze = mix(low, mid, .5) + light * .05;
  c = mix(c, haze, clamp(air * exp(-abs(p.y) * 1.3), 0., .97));
  /* The rock and the tower. One shape, always in the same place, in the shade of whatever is behind it. */
  { vec2 d = p - rock; float hump = .03 * exp(-pow(d.x / .085, 2.)) + .014 * exp(-pow((d.x + .08) / .06, 2.)) + (noise(vec2(p.x * 60., 1.)) - .5) * .006 - .004;
    float px = 1.5 / size.y, w = mix(.0125, .0085, clamp(d.y / .18, 0., 1.)); float shape = smoothstep(px, -px, d.y - hump) * step(0., d.y);
    shape = max(shape, smoothstep(px, -px, abs(d.x) - w) * step(0., d.y) * step(d.y, .184)); shape = max(shape, smoothstep(px, -px, abs(d.x) - .0135) * step(.184, d.y) * step(d.y, .1885));
    shape = max(shape, smoothstep(px, -px, abs(d.x) - .0075) * step(.1885, d.y) * step(d.y, .208)); shape = max(shape, smoothstep(px, -px, abs(d.x) - .0105 * (1. - (d.y - .208) / .016)) * step(.208, d.y) * step(d.y, .224));
    vec3 dark = mix(top, vec3(0.), .72) + light * .05 * smoothstep(-.012, .012, (across * wide < p.x ? -d.x : d.x)); float pane = step(.1905, d.y) * step(d.y, .206) * step(abs(d.x), .0055);
    dark = mix(dark, glow, pane * lamp); dark = mix(dark, haze, clamp(fog * .86, 0., .95)); c = mix(c, dark, shape);
    if (p.y < 0.) { float r = smoothstep(.05, .0, abs(p.x - rock.x + (noise(vec2(p.x * 20., p.y * 90. - t)) - .5) * .02) - .012) * exp(-depth * 5.); c = mix(c, dark * .8, r * .55 * (1. - fog * .8)); } }
  c += (hash(gl_FragCoord.xy + fract(t)) - .5) / 90.; gl_FragColor = vec4(c, 1.);
}`;
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const flat = (m: Mood): Flat => ({ sun: m.sun, across: m.across, stars: m.stars, cloud: m.cloud, fog: m.fog, lamp: m.lamp, top: rgb(m.top), mid: rgb(m.mid), low: rgb(m.low), light: rgb(m.light) });
const toward = (a: Flat, b: Flat, k: number) => Object.fromEntries(Object.keys(a).map(key => { const x = a[key as keyof Flat], y = b[key as keyof Flat]; return [key, typeof x === 'number' ? x + ((y as number) - x) * k : x.map((v, i) => v + ((y as number[])[i] - v) * k)]; })) as Flat;

function painter(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) return null;
  const part = (kind: number, source: string) => { const s = gl.createShader(kind)!; gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const program = gl.createProgram()!; gl.attachShader(program, part(gl.VERTEX_SHADER, vertex)); gl.attachShader(program, part(gl.FRAGMENT_SHADER, fragment)); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name), where: Record<string, WebGLUniformLocation | null> = {}; for (const n of ['size', 't', 'turn', 'tallness', 'sun', 'across', 'stars', 'cloud', 'fog', 'lamp', 'top', 'mid', 'low', 'light']) where[n] = at(n);
  return { paint(m: Flat, t: number, turn: number, horizon: number) {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(where.size, canvas.width, canvas.height); gl.uniform1f(where.t, t); gl.uniform1f(where.turn, turn); gl.uniform1f(where.tallness, horizon);
    for (const k of ['sun', 'across', 'stars', 'cloud', 'fog', 'lamp'] as const) gl.uniform1f(where[k], m[k]); for (const k of ['top', 'mid', 'low', 'light'] as const) gl.uniform3fv(where[k], m[k]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }, drop: () => gl.getExtension('WEBGL_lose_context')?.loseContext() };
}

/** Keeps a canvas at its mood. The light takes about a second to change, whatever it changes to. */
export function sky(canvas: HTMLCanvasElement, given: { mood: Mood; from?: Mood; horizon?: number }) {
  const brush = painter(canvas), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let { mood, horizon = .36 } = given, now = flat(given.from ?? mood), pace = mood.pace, turn = 2.2, last = performance.now(), frame = 0, seen = true, slow = given.from ? 1.6 : 1.1;
  const fit = () => { const k = Math.min(1, 1100 / canvas.clientWidth) * Math.min(devicePixelRatio, 1.5), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k); if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; if (still) draw(); } };
  const draw = () => brush?.paint(now, still ? 8 : performance.now() / 1000, turn, horizon);
  const step = (at: number) => { frame = 0; const dt = Math.min(.1, (at - last) / 1000); last = at; now = toward(now, flat(mood), 1 - Math.exp(-dt * 2.6 / slow)); pace += (mood.pace - pace) * (1 - Math.exp(-dt * 2)); turn += dt * pace; draw(); if (seen) frame = requestAnimationFrame(step); };
  const size = new ResizeObserver(fit), view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !still && !frame) { last = performance.now(); frame = requestAnimationFrame(step); } });
  size.observe(canvas); fit(); if (still) { now = flat(mood); draw(); } else view.observe(canvas);
  return { update(next: typeof given) { if (next.mood === mood) return; mood = next.mood; slow = 1.1; if (still) { now = flat(mood); draw(); } }, destroy() { cancelAnimationFrame(frame); size.disconnect(); view.disconnect(); brush?.drop(); } };
}

const kept = new Map<Mood, string>(); let easel: { canvas: HTMLCanvasElement; brush: ReturnType<typeof painter> } | undefined;
/** The same place as a small still picture, for a row. */
export function still(mood: Mood) {
  let found = kept.get(mood); if (found !== undefined) return found;
  if (!easel) { const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 200; easel = { canvas, brush: painter(canvas) }; }
  easel.brush?.paint(flat(mood), 8, 2.75, .3); found = easel.brush ? easel.canvas.toDataURL('image/webp', .85) : ''; kept.set(mood, found); return found;
}
