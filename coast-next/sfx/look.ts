import { loose, onCard, program, rowsOf } from '../../coastal/effects/loose';
import type { Cover } from '../../coastal/effects/marks';
import type { Ledge } from '../../coastal/effects/weather';
import { FAR, NEAR, STEP, type Drift, type Flake, type Snow } from './snow';

/** How the snow of `snow.ts` looks. Colour is multiplied by how much of it there is. */
const head = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const place = `uniform vec2 screen; vec4 spot(vec2 p) { return vec4((p / screen * 2. - 1.) * vec2(1., -1.), 0., 1.); }
vec2 corner() { return vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; }
`;
const flake = { names: ['screen', 'time'], vertex: `${head}${place}
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; out vec2 at; flat out vec4 more; flat out vec4 self;
void main() { at = corner() * (vec2(b.z, b.z + b.w) * (b.z > 2. ? 1.9 : 1.4) + 1.); more = b; self = c; vec2 way = a.zw; gl_Position = spot(a.xy + way * at.y + vec2(-way.y, way.x) * at.x); }`, fragment: `${head}
in vec2 at; flat in vec4 more; flat in vec4 self; uniform float time; out vec4 colour;
float line(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
void main() {
  // Smeared along its way when it is fast. A crystal also turns in space, so it is narrow now and then.
  float r = more.z, blur = more.y, px = 1. / (r * DENSE); vec2 q = vec2(at.x, sign(at.y) * max(0., abs(at.y) - more.w)) / r;
  float k = cos(self.x), s = sin(self.x), d0 = length(q); q = mat2(k, s, -s, k) * q; float flat_ = mix(.3, 1., abs(self.y)); vec2 p = vec2(q.x, q.y / flat_); float d = length(p);
  if (self.w > .5) {
    // Dust: a grain, or a wisp of many that are too fine to tell apart.
    float e = length(at / vec2(r, r + more.w)), there = r > 2. ? exp(-3. * e * e) * smoothstep(1.7, .9, e) : smoothstep(1.3, .2, e);
    colour = vec4(.9, .95, 1., 1.) * there * more.x; return;
  }
  if (r > 2.) {
    // Six arms the same, each with branches of its own length: no two crystals look alike.
    float turn = atan(p.y, p.x), arm = floor(turn / 1.0472 + .5), a = turn - arm * 1.0472; vec2 f = d * vec2(cos(a), abs(sin(a)));
    float one = .22 + .2 * fract(self.z * 7.1), two = .5 + .18 * fract(self.z * 3.7), wide = max(.055, .55 * px) + .035 * fract(self.z * 5.3);
    float g = line(f, vec2(0.), vec2(.96, 0.));
    g = min(g, line(f, vec2(one, 0.), vec2(one + .2, .2 + .12 * fract(self.z * 11.))));
    g = min(g, line(f, vec2(two, 0.), vec2(two + .22, .24)) + .006);
    g = min(g, line(f, vec2(.8, 0.), vec2(.93, .13)) + .01);
    // A plate in the middle of it.
    float hexagon = f.x * .985 + f.y * .1 - .12 - .2 * step(.55, fract(self.z * 2.3));
    // Out of focus the same crystal runs together, till only its six sides are left of it.
    float edge = px + blur * .34, there = max(smoothstep(edge, -edge, g - wide - blur * .06), .72 * smoothstep(edge, -edge, hexagon)) * smoothstep(1.5, 1. - blur * .7, d);
    // Each arm is a facet that catches the light when it is turned to it.
    float facet = .5 + .5 * sin(arm * 1.9 + self.x * 2. + self.y * 5. + self.z * 20.), flash = pow(.5 + .5 * sin(time * 1.7 + self.z * 80. + self.y * 4.), 24.);
    vec3 c = mix(vec3(.56, .68, .9), vec3(1.), clamp(.35 + .75 * facet - .25 * f.y * 3. + flash, 0., 1.));
    float halo = .16 * exp(-2.6 * d0) + flash * .35 * exp(-3.4 * d0);
    // And once in a while all of it, with a glint in a cross.
    vec2 g2 = abs(at) / r; float star = (1. - blur) * flash * (exp(-g2.x * 16. - g2.y * 2.4) + exp(-g2.y * 16. - g2.x * 2.4)) * smoothstep(1.85, .9, max(g2.x, g2.y));
    colour = vec4(c * there + vec3(.8, .9, 1.) * halo * smoothstep(1.85, 1., d0) + star, there) * more.x; return;
  }
  // Out of focus a grain is a soft point of light, sharp it glitters.
  float soft = mix(.35 + px, .5, blur), there = smoothstep(1. + soft * .3, 1. - soft, d0);
  // Smeared out there is less of it in each place, and least where it was a moment ago.
  float smear = more.w / r; there *= mix(1., smoothstep(-1., .8, at.y / (more.w + r)), min(1., smear)) / (1. + .3 * smear);
  float glitter = blur < .5 ? pow(.5 + .5 * sin(time * 2.3 + self.z * 90.), 16.) : 0.;
  vec3 c = mix(vec3(.74, .84, 1.), vec3(1.), max(smoothstep(1., .1, d0) * (1. - blur * .5), glitter));
  colour = (vec4(c * there, there) + vec4(vec3(.7) * glitter * exp(-1.6 * d0 * d0), 0.)) * more.x;
}`.replace('DENSE', '2.') };
const drift = { names: ['screen', 'box', 'corner_', 'heights', 'last', 'much', 'time', 'seed', 'lean'], vertex: `${head}${place}uniform vec4 box; out vec2 p;
void main() { p = (corner() * .5 + .5) * (box.zw + vec2(24., 120.)) - vec2(12., 72.); gl_Position = spot(box.xy + p); }`, fragment: `${head}
in vec2 p; uniform vec4 box; uniform float corner_, much, time, seed, last, lean; uniform sampler2D heights; out vec4 colour;
float hash1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y); }
float rounded(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_ + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
float one(int i) { return texelFetch(heights, ivec2(clamp(i, 0, int(last)), 0), 0).r; }
float high(float x) { float at = clamp(x / ${STEP}., 0., last); int i = int(at); float f = fract(at); f = f * f * (3. - 2. * f); return mix(one(i), one(i + 1), f); }
float down(float x) { float near = min(x, box.z - x), r = corner_; if (near >= r) return 0.; float off = r - max(near, 0.); return r - sqrt(max(0., r * r - off * off)); }
void main() {
  float x = clamp(p.x, 0., box.z), h = high(x), base = down(x); if (h < .12) discard;
  float slope = (high(x + 3.) - high(x - 3.)) / 6. - (down(x + 1.) - down(x - 1.)) * .5, top = base - h - (soft(vec2(p.x * .9, seed)) - .5) * .9 * min(1., h / 3.);
  // It hangs over in lobes, further on the side the wind blows it to.
  float lip = min(min(9., box.w * .1), h * .5) * (.2 + 1.15 * soft(vec2(p.x / 11., seed * 3.))) * (1. + .8 * lean * (x / box.z * 2. - 1.));
  float out_ = max(0., abs(p.x - box.z * .5) - box.z * .5); lip -= out_ * 2.; top += out_ * out_ * .8;
  float under = base + lip, there = smoothstep(-.6, .6, (p.y - top) / sqrt(1. + slope * slope)) * smoothstep(.6, -.6, p.y - under) * smoothstep(.1, 1.2, h);
  float deep = clamp((p.y - top) / (h + lip), 0., 1.), body = smoothstep(under - 4.5, under, p.y);
  vec3 n = normalize(vec3(-slope * (1. - deep), -(1. - deep) * 1.1 + body * .7, .55 + deep * .5)), l = normalize(vec3(-.45, -.8, .42));
  float grain = soft(p * 1.4 + seed), lit = max(0., dot(n, l));
  vec3 c = mix(vec3(.5, .61, .82), vec3(1., 1., .99), clamp(.18 + .95 * lit + (grain - .5) * .12, 0., 1.));
  // Light goes into it a little way, so the crest glows.
  c += vec3(.1, .12, .16) * exp(-(p.y - top) / 3.);
  float r = hash1(floor(p / 1.3) + seed), glint = step(.982, r) * pow(.5 + .5 * sin(r * 1300. + time * .8), 18.);
  // What it stands on is in its shadow.
  float shade = .42 * exp(-max(0., p.y - under) / 5.) * smoothstep(14., 4., p.y - under) * step(under, p.y) * smoothstep(0., 8., h) * clamp(.5 - rounded(p - box.zw * .5, box.zw * .5, corner_), 0., 1.);
  colour = (vec4(min(c + glint, 1.) * there, there) + vec4(0., 0., 0., shade * (1. - there))) * much;
}` };
/** How much room a drift has on its picture round what it lies on. */
export const ROOM = { side: 12, over: 72, under: 48 };
const WIDEST = 1024;

/** Draws one drift, wherever that is said to be. */
function lies(gl: WebGL2RenderingContext) {
  const { program: shader, at } = program(gl, drift.vertex, drift.fragment, drift.names), heights = gl.createTexture(), plain = gl.createVertexArray(), row = new Float32Array(WIDEST);
  gl.bindTexture(gl.TEXTURE_2D, heights); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, WIDEST, 1);
  for (const which of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, which, gl.NEAREST);
  return (one: Drift, x: number, y: number, by: number, screen: [number, number], much: number, snow: Snow) => {
    const { high, wide, corner, ledge } = one, count = Math.min(WIDEST, high.length);
    gl.useProgram(shader); gl.bindVertexArray(plain); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, heights);
    row.set(high.subarray(0, count)); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, count, 1, gl.RED, gl.FLOAT, row);
    gl.uniform2f(at.screen!, screen[0] / by, screen[1] / by); gl.uniform4f(at.box!, x / by, y / by, wide, ledge.own!.height); gl.uniform1f(at.corner_!, corner); gl.uniform1f(at.last!, count - 1);
    gl.uniform1f(at.much!, much); gl.uniform1f(at.time!, snow.now); gl.uniform1f(at.seed!, ledge.seed % 50); gl.uniform1f(at.lean!, snow.lean);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

/** What falls, and what lies on glass over the page: on one canvas over the screen. */
export function falling(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2');
  if (!gl) return;
  const make = () => {
    const array = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); rowsOf(gl, 3);
    for (const i of [0, 1, 2]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
    return { array, buffer, flakes: program(gl, flake.vertex, flake.fragment, flake.names), cuts: loose(gl), lies: lies(gl) };
  };
  let made = make(); const rows = new Float32Array(12 * 2048);
  const card = onCard(canvas, gl, () => (made = make()));
  return {
    stop: card.stop,
    draw(snow: Snow, page: Ledge[], over: Ledge[], covers: Cover[], density: number) {
      const { width, height } = snow, wide = Math.round(width * density), high = Math.round(height * density);
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      gl.viewport(0, 0, wide, high); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const some = (which: (one: Flake) => boolean) => {
        let count = 0;
        for (const one of snow.flakes) {
          if (!which(one) || count >= 2048) continue;
          const { depth, r, age, turn, sway } = one, speed = Math.hypot(one.vx, one.vy) || 1, near = Math.max(0, (depth - NEAR) / (1 - NEAR)), far = Math.max(0, (FAR - depth) / FAR), spin = (sway - 0.95) * 1.7;
          // The further from where it is sharp, the softer and the less of it.
          rows.set([one.x, one.y, one.vx / speed, one.vy / speed, one.here * (depth >= NEAR ? 0.62 - 0.3 * near : depth < FAR ? 0.62 - 0.36 * far : 0.95), depth >= NEAR ? 0.7 + 0.3 * near : depth < FAR ? 0.6 + 0.4 * far : 0, r, Math.max(0, speed - 110) * 0.009 * (r > 2 ? 0.45 : 1), turn + age * spin, Math.cos(age * sway * 1.3 + turn * 3), (turn * 13.7) % 1, 0], 12 * count++);
        }
        put(count);
      };
      const put = (count: number) => {
        if (!count) return;
        gl.useProgram(made.flakes.program); gl.uniform2f(made.flakes.at.screen!, width, height); gl.uniform1f(made.flakes.at.time!, snow.now); gl.bindVertexArray(made.array); gl.bindBuffer(gl.ARRAY_BUFFER, made.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, rows.subarray(0, 12 * count), gl.STREAM_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      };
      const smoke = () => {
        let count = 0;
        for (const { x, y, vx, vy, r, age, lasts, much } of snow.dust) {
          const speed = Math.hypot(vx, vy) || 1, at = age / lasts, wisp = r > 2;
          rows.set([x, y, vx / speed, vy / speed, much * Math.min(1, age * 12) * (1 - at) * (wisp ? 0.16 : 0.6), 0, r * (wisp ? 1 + 1.4 * at : 1), speed * (wisp ? 0.09 : 0.005), 0, 1, 0, 1], 12 * count++);
        }
        put(count);
      };
      const cut = (all: Cover[]) => { if (!all.length) return; made.cuts.clear(); for (const one of all) made.cuts.cover(one); made.cuts.draw(width, height, density); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
      // What is far away falls behind what stands on the page.
      some(({ depth }) => depth < FAR);
      cut(page.filter(({ box, share }) => share && box.width && box.y < height && box.y + box.height > 0));
      some(({ depth }) => depth >= FAR && depth < NEAR); smoke(); some(({ depth }) => depth >= NEAR);
      cut(covers.filter(({ shows }) => !shows));
      for (const ledge of over) { const one = snow.drifts.get(ledge); if (one && ledge.share) made.lies(one, ledge.box.x, ledge.box.y, ledge.by || 1, [width, height], ledge.share, snow); }
    },
  };
}

type Spot = { canvas: HTMLCanvasElement; wide: number; density: number; x: number; y: number; at: number; bare: boolean; shown: Float32Array; cut?: HTMLElement };
/** What cuts off a thing on the page above, like a row that moves sideways. The page itself does not: what is gone there is out of sight. */
function cuts(node: HTMLElement) {
  for (let at = node.parentElement; at && !at.dataset.layer; at = at.parentElement) if (getComputedStyle(at).overflowY !== 'visible' && at.scrollHeight <= at.clientHeight + 1) return at;
}
/** The most drifts that get a new picture at once, and after how many seconds one does: soon when its snow has changed, and now and then for its glints. */
const TURNS = 2, SOON = 0.05, GLINTS = 0.25;
/**
 * What lies on the page, each drift on a picture that stands in the page with what it lies on, as the kit's own snow does (`coastal/effects/settled.ts`):
 * a finger scrolls the page before any script hears of it, and what is drawn on the screen would trail.
 */
export function lying() {
  const press = new OffscreenCanvas(1, 1), gl = press.getContext('webgl2'), spots = new Map<HTMLElement, Spot>();
  if (!gl) return;
  let paint = lies(gl);
  const card = onCard(press as unknown as HTMLCanvasElement, gl, () => (paint = lies(gl)));
  const stand = (node: HTMLElement): Spot => {
    const canvas = document.createElement('canvas'), { overflowX, overflowY } = getComputedStyle(node), glass = node.firstElementChild;
    canvas.setAttribute('data-lg-ignore', ''); canvas.setAttribute('data-settled', ''); canvas.setAttribute('aria-hidden', 'true'); canvas.className = 'coastal-settled'; canvas.style.zIndex = '1';
    if (overflowX !== 'visible' || overflowY !== 'visible') node.after(canvas); else if (glass?.matches('[data-lg-canvas]')) glass.after(canvas); else node.prepend(canvas);
    return { canvas, wide: 0, density: 0, x: 0, y: 0, at: -1, bare: true, shown: new Float32Array(0), cut: cuts(node) };
  };
  const leave = (node: HTMLElement, { canvas }: Spot) => { canvas.width = canvas.height = 0; canvas.remove(); spots.delete(node); };
  const high = ROOM.over + ROOM.under;
  return {
    draw(snow: Snow, found: { node: HTMLElement; ledge: Ledge }[], density: number) {
      const gone = new Map(spots), now: { spot: Spot; one: Drift; dx: number; dy: number }[] = [];
      // Read everything first and write after that, or the page is laid out again for each.
      for (const { node, ledge } of found) {
        const one = snow.drifts.get(ledge), { box } = ledge;
        if (!one || box.y < -snow.height / 2 || box.y > snow.height * 1.5 || box.x > snow.width * 1.5 || box.x + box.width < -snow.width / 2 || !(spots.has(node) || one.high.some((lies) => lies > 0.12))) continue;
        gone.delete(node);
        let spot = spots.get(node);
        if (!spot) spots.set(node, (spot = stand(node)));
        const at = spot.canvas.getBoundingClientRect(), by = spot.wide && at.width ? at.width / spot.wide : 1;
        // Lifted it is a little nearer to that for a moment, which does not count.
        if (spot.cut && Math.abs((ledge.by || 1) - 1) < 0.002) snow.free.set(ledge, Math.max(4, (box.y - spot.cut.getBoundingClientRect().y) / (ledge.by || 1) - 1));
        now.push({ spot, one, dx: (box.x - ROOM.side * by - at.x) / by, dy: (box.y - ROOM.over * by - at.y) / by });
      }
      for (const [node, spot] of gone) leave(node, spot);
      for (const { spot, dx, dy } of now) if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) { spot.x += dx; spot.y += dy; spot.canvas.style.left = `${spot.x}px`; spot.canvas.style.top = `${spot.y}px`; }
      const waits = now.filter(({ spot, one }) => snow.now - spot.at > GLINTS || (snow.now - spot.at > SOON && (one.high.length !== spot.shown.length || one.high.some((lies, i) => Math.abs(lies - spot.shown[i]!) > 0.3))) || spot.wide !== Math.ceil(one.wide) + 2 * ROOM.side || spot.density !== density).sort((a, b) => a.spot.at - b.spot.at).slice(0, TURNS);
      for (const { spot, one } of waits) {
        const { canvas } = spot, wide = Math.ceil(one.wide) + 2 * ROOM.side, bare = !one.high.some((lies) => lies > 0.12), w = Math.round(wide * density), h = Math.round(high * density);
        if (spot.wide !== wide || spot.density !== density) { canvas.style.width = `${wide}px`; canvas.style.height = `${high}px`; spot.wide = wide; spot.density = density; }
        spot.at = snow.now; spot.shown = one.high.slice();
        if (bare && spot.bare) continue;
        spot.bare = bare;
        // The picture is handed over as it is, on the graphics card, and never read back.
        if (press.width !== w || press.height !== h) { press.width = w; press.height = h; }
        gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND);
        if (!bare) paint(one, ROOM.side, ROOM.over, 1, [wide, high], 1, snow);
        canvas.getContext('bitmaprenderer')!.transferFromImageBitmap(press.transferToImageBitmap());
      }
    },
    stop() { for (const [node, spot] of spots) leave(node, spot); card.stop(); },
  };
}
