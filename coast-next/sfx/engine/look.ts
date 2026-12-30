import { loose, onCard, program, rowsOf } from '../../../coastal/effects/loose';
import type { Cover } from '../../../coastal/effects/marks';
import type { Ledge } from '../../../coastal/effects/weather';
import type { Falls } from './falls';
import { FAR, NEAR, STEP, type Pile, type Piece } from './matter';

/**
 * How an effect is painted, as two functions in GLSL. Both give a colour multiplied by how much of it there is.
 * Where it is, how it moves and what stands in front of it is done here, so a new effect only says what it looks like.
 */
export type Look = {
  /**
   * `vec4 piece()`, one in the air. It can use `at` (px from its middle, y along its way), `lit` (the same, but y down the screen), `r` (its size), `long_` (how far speed smears it, px), `blur` (0 sharp to 1),
   * `turn` and `tilt` (how it is turned, and how far it is turned away: -1 to 1), `seed` (0 to 1, its own), `time` and `px` (one px of the screen).
   */
  piece: string;
  /** `vec4 lies()`, what lies on one thing. It can use `p` (px from the top left of that), `box.zw` (its size), `high(x)` and `down(x)` (how high it lies there, and how far the corner has come down), `lean` (-1 to 1), `wraps` (1 when it lies round the corners, straight out from them), `seed`, `time`, `hash1` and `soft` (noise). */
  lies?: string;
  /** The colour of what the wind blows off it. */
  dust?: readonly [number, number, number];
};

const head = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const place = `uniform vec2 screen; vec4 spot(vec2 p) { return vec4((p / screen * 2. - 1.) * vec2(1., -1.), 0., 1.); }
vec2 corner() { return vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; }
`;
const pieces = (look: Look) => ({ names: ['screen', 'time', 'px'], vertex: `${head}${place}
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; out vec2 at; out vec2 lit; flat out vec4 more; flat out vec4 self;
void main() { at = corner() * (vec2(b.z, b.z + b.w) * (b.z > 2. ? 1.9 : 1.4) + 1.); more = b; self = c; vec2 way = a.zw; lit = way * at.y + vec2(-way.y, way.x) * at.x; gl_Position = spot(a.xy + lit); }`, fragment: `${head}
in vec2 at; in vec2 lit; flat in vec4 more; flat in vec4 self; uniform float time, px; out vec4 colour;
float r, long_, blur, turn, tilt, seed;
float hash_(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float soft_(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash_(i), hash_(i + vec2(1, 0)), f.x), mix(hash_(i + vec2(0, 1)), hash_(i + vec2(1, 1)), f.x), f.y); }
${look.piece}
void main() {
  r = more.z; long_ = more.w; blur = more.y; turn = self.x; tilt = self.y; seed = self.z;
  if (self.w > .5) {
    // Dust: a grain that glitters, or a wisp of many too fine to tell apart: threads along its way, that come undone as it goes.
    float e = length(at / vec2(r, r + long_)), there;
    if (r > 2.) {
      float threads = soft_(vec2(at.x / 4. + 1.6 * soft_(vec2(at.y / 30., seed * 40.)), at.y / 40. + seed * 90.)) * .65 + soft_(at / vec2(2., 18.) + seed * 50.) * .35;
      there = exp(-2.4 * e * e) * smoothstep(1.7, .9, e) * mix(1., smoothstep(.2, .8, threads) * 1.7, .3 + .5 * tilt);
    } else there = smoothstep(1.3, .2, e) * (.55 + .9 * pow(.5 + .5 * sin(time * 5. + seed * 80.), 6.));
    there = min(there, 1.);
    colour = vec4(${(look.dust ?? [1, 1, 1]).map((part) => part.toFixed(3)).join()}, 1.) * there * more.x; return;
  }
  colour = piece() * more.x;
}` });
const lying = (look: Look) => ({ names: ['screen', 'box', 'corner_', 'heights', 'last', 'much', 'time', 'seed', 'lean', 'room', 'wraps'], vertex: `${head}${place}uniform vec4 box; uniform vec3 room; out vec2 at_;
void main() { at_ = (corner() * .5 + .5) * (box.zw * vec2(1., 0.) + vec2(2. * room.x, room.y + room.z)) - room.xy; gl_Position = spot(box.xy + at_); }`, fragment: `${head}
in vec2 at_; vec2 p; uniform vec4 box; uniform float corner_, much, time, seed, last, lean, wraps; uniform sampler2D heights; out vec4 colour;
float hash1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y); }
float rounded(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_ + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
float one(int i) { return texelFetch(heights, ivec2(clamp(i, 0, int(last)), 0), 0).r; }
float down(float x) { float near = min(x, box.z - x), r = corner_; if (near >= r) return 0.; float off = r - max(near, 0.); return r - sqrt(max(0., r * r - off * off)); }
float high(float x) { float at = clamp(x / ${STEP}., 0., last); int i = int(at); float f = fract(at); f = f * f * (3. - 2. * f); return mix(one(i), one(i + 1), f); }
// Round a corner everything is turned along with it: as far out from the corner here is as far up as there, so a look needs to know of nothing but a top.
vec2 unrolled(vec2 p) {
  float r = corner_, side = p.x < box.z * .5 ? 1. : -1., x = side > 0. ? p.x : box.z - p.x; vec2 q = vec2(r - x, r - p.y);
  if (q.x <= 0. || r <= 0.) return p;
  // Under where the corner ends it comes to a round end.
  float out_ = q.y > 0. ? length(q) - r : (q.x > r ? 1. : -1.) * length(vec2(q.x - r, q.y)), u = q.y > 0. ? r - r * q.x / max(length(q), .001) : 0.;
  return vec2(side > 0. ? u : box.z - u, down(u) - out_);
}
${look.lies}
void main() { p = wraps > .5 ? unrolled(at_) : at_; colour = lies() * much; }` });

/** How much room what lies has round what it lies on: to the sides, over it and under its top. */
export type Room = { side: number; over: number; under: number };
/** What stays the same for one thing, and as much over it as is used, in a few sizes so it seldom changes. */
export function roomOf({ high, corner, ledge, wraps }: Pile): Room {
  const most = high.reduce((a, b) => Math.max(a, b), 0);
  return { side: 12, over: most > 34 ? 72 : most > 14 ? 38 : 18, under: Math.ceil(2.5 * Math.min(9, ledge.own!.height / 10) + 14 + corner * (wraps ? 1 : 0.4)) };
}
const WIDEST = 1024;

/** Paints what lies on one thing, wherever that is said to be. */
export function painter(gl: WebGL2RenderingContext, look: Look) {
  const source = lying(look), { program: shader, at } = program(gl, source.vertex, source.fragment, source.names), heights = gl.createTexture(), plain = gl.createVertexArray(), row = new Float32Array(WIDEST);
  gl.bindTexture(gl.TEXTURE_2D, heights); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, WIDEST, 1);
  for (const which of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, which, gl.NEAREST);
  return ({ high, wide, corner, ledge, wraps }: Pile, room: Room, x: number, y: number, by: number, screen: [number, number], much: number, { now, air: { lean } }: Falls) => {
    const count = Math.min(WIDEST, high.length);
    gl.useProgram(shader); gl.bindVertexArray(plain); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, heights);
    row.set(high.subarray(0, count)); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, count, 1, gl.RED, gl.FLOAT, row);
    gl.uniform2f(at.screen!, screen[0] / by, screen[1] / by); gl.uniform4f(at.box!, x / by, y / by, wide, ledge.own!.height); gl.uniform3f(at.room!, room.side, room.over, room.under);
    gl.uniform1f(at.corner_!, corner); gl.uniform1f(at.last!, count - 1); gl.uniform1f(at.much!, much); gl.uniform1f(at.time!, now); gl.uniform1f(at.seed!, ledge.seed % 50); gl.uniform1f(at.lean!, lean); gl.uniform1f(at.wraps!, wraps ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

const SPAN = 12, MANY = 2048;
/** What falls, and what lies on glass over the page: on one canvas over the screen. */
export function onScreen(canvas: HTMLCanvasElement, look: Look) {
  const gl = canvas.getContext('webgl2');
  if (!gl) return;
  const source = pieces(look);
  const make = () => {
    const array = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); rowsOf(gl, 3);
    for (const i of [0, 1, 2]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 4 * SPAN, i * 16);
    return { array, buffer, pieces: program(gl, source.vertex, source.fragment, source.names), cuts: loose(gl), paint: look.lies ? painter(gl, look) : undefined };
  };
  let made = make(), count = 0;
  const rows = new Float32Array(SPAN * MANY), card = onCard(canvas, gl, () => (made = make()));
  return {
    stop: card.stop,
    draw(falls: Falls, page: Ledge[], over: Ledge[], covers: Cover[], density: number) {
      const { width, height } = falls, wide = Math.round(width * density), high = Math.round(height * density);
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      gl.viewport(0, 0, wide, high); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const row = (...one: number[]) => { if (count < MANY) rows.set(one, SPAN * count++); };
      const put = () => {
        if (!count) return;
        gl.useProgram(made.pieces.program); gl.uniform2f(made.pieces.at.screen!, width, height); gl.uniform1f(made.pieces.at.time!, falls.now); gl.uniform1f(made.pieces.at.px!, 1 / density);
        gl.bindVertexArray(made.array); gl.bindBuffer(gl.ARRAY_BUFFER, made.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, rows.subarray(0, SPAN * count), gl.STREAM_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        count = 0;
      };
      const some = (which: (one: Piece) => boolean) => {
        for (const one of falls.pieces) {
          if (!which(one)) continue;
          const { depth, r, age, turn, sway } = one, speed = Math.hypot(one.vx, one.vy) || 1, near = Math.max(0, (depth - NEAR) / (1 - NEAR)), far = Math.max(0, (FAR - depth) / FAR);
          // The further from where it is sharp, the softer and the less of it. Even what is sharp is not all equally so.
          const much = depth >= NEAR ? 0.62 - 0.3 * near : depth < FAR ? 0.62 - 0.36 * far : 0.95, blur = depth >= NEAR ? 0.7 + 0.3 * near : depth < FAR ? 0.6 + 0.4 * far : one.loose ? 0 : 0.3 * Math.abs(depth - 0.58) / 0.22;
          row(one.x, one.y, one.vx / speed, one.vy / speed, one.here * much, blur, r, Math.max(0, speed - 110) * 0.009 * (r > 2 ? 0.12 : 1), turn + age * (sway - 0.95) * 1.7, Math.cos(age * sway * 1.3 + turn * 3), (turn * 13.7) % 1, 0);
        }
        put();
      };
      const cut = (all: Cover[]) => { if (!all.length) return; made.cuts.clear(); for (const one of all) made.cuts.cover(one); made.cuts.draw(width, height, density); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
      // What is far away falls behind what stands on the page.
      some(({ depth }) => depth < FAR);
      cut(page.filter(({ box, share }) => share && box.width && box.y < height && box.y + box.height > 0));
      some(({ depth }) => depth >= FAR && depth < NEAR);
      for (const { x, y, vx, vy, r, age, lasts, much, seed } of falls.dust) {
        const speed = Math.hypot(vx, vy) || 1, at = age / lasts, wisp = r > 2;
        row(x, y, vx / speed, vy / speed, much * Math.min(1, age * 12) * (1 - at) * (wisp ? 0.2 : 0.95), 0, r * (wisp ? 1 + 1.3 * at : 1), wisp ? 14 + 22 * at + speed * 0.09 : speed * 0.005, 0, at, seed, 1);
      }
      put();
      some(({ depth }) => depth >= NEAR);
      cut(covers.filter(({ shows }) => !shows));
      for (const ledge of over) { const pile = falls.piles?.all.get(ledge); if (pile && ledge.share) made.paint?.(pile, roomOf(pile), ledge.box.x, ledge.box.y, ledge.by || 1, [width, height], ledge.share, falls); }
    },
  };
}
