import { closeCard, openCard } from '../materials/liquid-glass/vendor/scene/cards';
import { rootToken } from '../tokens/root';
import { own, type Mix, type Weather } from '../tokens/sky';

/** Draws one stretch of sea in any weather. What the weather is comes from `tokens/sky.ts`, this only knows how light falls. */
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

type Numbers = Record<string, number | number[]>;
/** A build may shorten a colour to one letter each for red, green and blue. */
const parts = (hex: string) => [0, 1, 2].map((i) => parseInt(hex.length === 4 ? hex[i + 1]!.repeat(2) : hex.slice(2 * i + 1, 2 * i + 3), 16) / 255);
/** A colour of the kit as the page has it, worked out once. */
const read = new Map<string, number[]>();
function colour(name: string) {
  const hex = name in own ? own[name as keyof typeof own] : rootToken(`--${name}`);
  if (!read.has(hex)) read.set(hex, parts(hex));
  return read.get(hex)!;
}
/** All of a mix together. What is left over is the page colour. */
const mixed = (mix: Mix) => {
  const shares = Object.entries(mix), rest = 100 - shares.reduce((sum, [, share]) => sum + share, 0);
  return [0, 1, 2].map((i) => [['canvas', rest] as const, ...shares].reduce((sum, [name, share]) => sum + (colour(name)[i]! * share) / 100, 0));
};
const single = ['sun', 'across', 'stars', 'cloud', 'fog', 'lamp'] as const, triple = ['top', 'mid', 'low', 'light'] as const;
/** As numbers, so one can turn into the other. */
export const flat = (weather: Weather): Numbers => Object.fromEntries([...single.map((name) => [name, weather[name]]), ...triple.map((name) => [name, mixed(weather[name])])]);
export const toward = (from: Numbers, to: Numbers, share: number): Numbers => Object.fromEntries(Object.entries(from).map(([name, a]) => {
  const b = to[name]!;
  return [name, typeof a === 'number' ? a + ((b as number) - a) * share : a.map((part, i) => part + ((b as number[])[i]! - part) * share)];
}));

/** No picture is made wider than this. It is all soft light, and the glass over it reads every one. */
const WIDEST = 1600;
/** How large a picture has to be to look sharp in a box, in px of the picture. */
export function sharp(width: number, height: number, density: number) {
  const scale = Math.min(density, WIDEST / width);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
/** How high the horizon is. Words stand on the foot of it, so in a tall picture it is higher, and in a strip there is little sea. */
export const horizonOf = (width: number, height: number) => (width < height * 1.2 ? 0.47 : width > height * 2.2 ? 0.3 : 0.36);

export type Painter = NonNullable<ReturnType<typeof painter>>;
/** Nothing when there is no graphics card to do it. */
export function painter(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return undefined;
  openCard(gl);
  const program = gl.createProgram()!;
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const part = gl.createShader(kind)!;
    gl.shaderSource(part, source); gl.compileShader(part); gl.attachShader(program, part);
  }
  gl.bindAttribLocation(program, 0, 'p');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries([...single, ...triple, 'size', 't', 'turn', 'tallness'].map((name) => [name, gl.getUniformLocation(program, name)]));
  return {
    /** `time` moves the water, in seconds, and `turn` is where the lamp looks. */
    paint(now: Numbers, time: number, turn: number) {
      const { width, height } = canvas;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(at.size!, width, height); gl.uniform1f(at.t!, time); gl.uniform1f(at.turn!, turn); gl.uniform1f(at.tallness!, horizonOf(width, height));
      for (const name of single) gl.uniform1f(at[name]!, now[name] as number);
      for (const name of triple) gl.uniform3fv(at[name]!, now[name] as number[]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    drop: () => { closeCard(gl); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

const kept = new Map<string, string>();
let easel: { canvas: HTMLCanvasElement; brush?: Painter } | undefined;
/** The same place as a picture that does not move. All of them are painted on one canvas, and each only once. */
export function still(name: string, weather: Weather, size: { width: number; height: number }) {
  const key = `${name} ${size.width} ${size.height}`, found = kept.get(key);
  if (found !== undefined) return found;
  if (!easel) { const canvas = document.createElement('canvas'); easel = { canvas, brush: painter(canvas) }; }
  Object.assign(easel.canvas, size);
  easel.brush?.paint(flat(weather), 8, 2.75);
  const picture = easel.brush ? easel.canvas.toDataURL('image/webp', 0.9) : '';
  if (kept.size > 48) kept.clear();
  kept.set(key, picture);
  return picture;
}
