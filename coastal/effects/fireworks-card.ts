import { closeCard, openCard } from '../materials/liquid-glass/vendor/scene/cards';
import { kinds, RISE, rising, lightOf, type FireworkInk, type Fireworks, type FireworkKind, type Shell } from './fireworks';
import type { Cover } from './marks';

/** The stars of a burst never leave the graphics card: where each one is follows from how it started and how old it is. */
const STEPS = 12;
const burst = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec4 way; layout(location=1) in vec4 star;
uniform vec2 screen, centre; uniform float radius, age, drag, fall, tail, wide, dot, pops, wind, linger; uniform vec2 turned; uniform int part;
out vec2 at; out float back, when; flat out float heat, seed, fade, half_, inner;
vec3 dir;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
vec2 place(float t) {
  vec3 p = dir * way.w * (1. - exp(-drag * t));
  // What flies towards you spreads further, so it is a ball and not a disc.
  return centre + radius * (p.xy / (1. - .24 * p.z) + vec2(0., fall * t * t / (linger * linger))) + vec2(wind * (t - (1. - exp(-drag * t)) / drag), 0.);
}
void main() {
  float cs = cos(turned.x), sn = sin(turned.x), ct = cos(turned.y), st = sin(turned.y);
  dir = way.xyz; dir.xy = mat2(cs, sn, -sn, cs) * dir.xy; dir.yz = mat2(ct, st, -st, ct) * dir.yz;
  float t = max(0., age - star.y), life = star.x * linger;
  heat = t / life; seed = star.w; back = 0.; when = 0.; at = vec2(0.);
  fade = step(.0001, t) * smoothstep(1., .72, heat);
  vec2 spot; inner = step(star.z, 0.); half_ = wide * abs(star.z) * (1. + .35 * dir.z);
  if (part == 0) {
    back = float(gl_VertexID >> 1) / ${STEPS}.;
    float side = float(gl_VertexID & 1) * 2. - 1., first = max(0., t - tail * min(1., t * 2.2));
    when = mix(t, first, back);
    vec2 here = place(when), along = place(when + .02) - here;
    along = length(along) > .001 ? normalize(along) : vec2(0., 1.);
    half_ *= 1. - .55 * back;
    at = vec2(side * (half_ + dot), 0.);
    spot = here + vec2(-along.y, along.x) * at.x;
  } else {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
    float far = part == 2 ? radius * 1.9 : half_ * 6.5;
    at = corner; spot = (part == 2 ? centre : place(t)) + corner * far;
    // At its end it goes off in small pops round where it was, each somewhere else.
    if (part == 1) { float beat = floor(age * 18. + seed * 9.); spot += pops * smoothstep(.45, .7, heat) * radius * .16 * (vec2(hash(beat + seed * 71.), hash(beat + seed * 37.)) - .5); }
  }
  if (part != 2 && fade <= 0.) spot = vec2(-1e4);
  gl_Position = vec4((spot / screen * 2. - 1.) * vec2(1., -1.), 0., 1.);
}`;
const burstPaint = `#version 300 es
precision highp float; precision highp int;
in vec2 at; in float back, when; flat in float heat, seed, fade, half_, inner;
uniform int part; uniform float glitter, light, age, turns, pops; uniform vec3 hot, ink, heart, ember;
out vec4 colour;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  if (part == 2) {
    float far = max(0., 1. - length(at));
    vec3 glow = ink * light * .34 * far * far * far;
    // A hair of noise, or so faint a glow shows its steps.
    glow += (hash(gl_FragCoord.x + gl_FragCoord.y * 157.31) - .5) / 255.;
    glow = max(glow, 0.);
    colour = vec4(glow, max(glow.r, max(glow.g, glow.b))); return;
  }
  // It burns white, then in its colour, then as an ember.
  float cooled = heat + back * .5;
  vec3 own = mix(ink, heart, max(inner, turns * smoothstep(.3, .48, heat)));
  vec3 paint = mix(mix(hot, own, smoothstep(.02, .3, cooled)), mix(ember, own * .6, step(.5, max(inner, turns))), smoothstep(.55, 1.15, cooled));
  // Late on it flickers, each at its own pace.
  float flicker = 1. - glitter * smoothstep(.35, .7, heat) * .75 * step(.5, hash(floor(age * 24. + seed * 40.) + seed * 91.));
  float pop = pops * smoothstep(.45, .7, heat);
  flicker = mix(flicker, 2.2 * step(.55, hash(floor(age * 18. + seed * 9.) + seed * 23.)), pop); paint = mix(paint, hot, .6 * pop);
  float much;
  if (part == 0) {
    float across = at.x / max(half_, .3);
    // What it drops on its way stays where it was dropped, and glows on there for a while.
    float grain = hash(floor(when * 46. + seed * 17.) + seed * 53.), sparkle = smoothstep(.45, 1., grain) * 2.;
    much = exp(-across * across * 1.6) * pow(1. - back, 1.5) * mix(1., sparkle, glitter * smoothstep(.08, .4, back));
    much *= .85;
  } else {
    float far = length(at);
    much = (exp(-far * far * 34.) + .2 * pow(max(0., 1. - far), 3.)) * flicker;
  }
  much *= fade;
  colour = vec4(paint * much, much * max(paint.r, max(paint.g, paint.b)));
}`;
/** Loose sparks, and what stands in front of all of it and takes it away. */
const loose = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c;
uniform vec2 screen; out vec2 at; flat out vec4 box; flat out vec4 more; flat out vec4 paint;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  box = a; more = b; paint = c; at = corner * (a.zw + 1.);
  vec2 spot = a.xy + (b.w > 0. ? at : mat2(b.x, -b.y, b.y, b.x) * at);
  gl_Position = vec4((spot / screen * 2. - 1.) * vec2(1., -1.), 0., 1.);
}`;
const loosePaint = `#version 300 es
precision highp float; precision highp int;
in vec2 at; flat in vec4 box; flat in vec4 more; flat in vec4 paint; uniform float dot; out vec4 colour;
float rounded(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_ + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
void main() {
  if (more.w == 0.) {
    vec2 p = at / box.zw; float much = paint.a * exp(-3.2 * dot(p, p));
    colour = vec4(paint.rgb * much, much * max(paint.r, max(paint.g, paint.b))); return;
  }
  float much = paint.a * clamp(.5 - rounded(at, box.zw, more.x) / DOT, 0., 1.);
  if (more.w == 2.) {
    vec2 p = at / box.zw * .5 + .5; int to = int(more.y);
    much *= smoothstep(0., .2, to == 1 ? 1. - p.x : to == 2 ? p.x : to == 3 ? 1. - p.y : p.y);
  }
  colour = vec4(0., 0., 0., much);
}`.replace('uniform float dot', 'uniform float DOT');

export type Rgb = readonly [number, number, number];
/** One mould for each kind, made once. Every burst turns it another way, so nothing is sent to the card for it. */
function mould(kind: FireworkKind) {
  const { stars, lasts } = kinds[kind], rows = new Float32Array(stars * 8);
  let seed = 7 + 34 * Object.keys(kinds).indexOf(kind);
  const chance = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const hoop = kind === 'ring' ? 60 : 0;
  for (let i = 0; i < stars; i++) {
    // An even shell, and in a peony a second one inside it.
    const inner = (kind === 'peony' && i % 4 === 0) || (kind === 'ring' && i >= hoop), of = stars - hoop;
    let z = 1 - (2 * (((i + of - (hoop % of)) % of) + 0.5)) / of + 0.05 * (chance() - 0.5), flat = Math.sqrt(Math.max(0, 1 - z * z));
    const way = i * 2.39996 + 0.25 * chance();
    let x = Math.cos(way) * flat, y = Math.sin(way) * flat;
    // The hoop stands at a slant, so each one is seen from another side.
    if (i < hoop) { const round = (i / hoop) * 2 * Math.PI, slant = 0.95; x = Math.cos(round) * Math.cos(slant); y = Math.sin(round); z = Math.cos(round) * Math.sin(slant); }
    const speed = i < hoop ? 0.96 + 0.03 * chance() : (inner ? (hoop ? 0.34 : 0.5) : kind === 'willow' ? 0.72 + 0.4 * chance() ** 2 : kind === 'crackle' ? 0.6 + 0.4 * chance() : 0.94) + 0.09 * chance();
    rows.set([x, y, z, speed, lasts * (0.6 + 0.38 * chance()), 0.05 * chance(), (0.65 + 0.7 * chance()) * (inner ? -1 : 1), chance()], i * 8);
  }
  return rows;
}

/** Draws them on a canvas of its own. Nothing without WebGL 2. */
export function fireworksCard(canvas: HTMLCanvasElement, colours: Record<FireworkInk | 'hot', Rgb>) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return;
  openCard(gl);
  const build = (vertex: string, fragment: string, names: string[]) => {
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`fireworks: ${gl.getShaderInfoLog(shader)}`);
      gl.attachShader(program, shader); gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`fireworks: ${gl.getProgramInfoLog(program)}`);
    return { program, at: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<string, WebGLUniformLocation | null> };
  };
  const rowsOf = (size: number) => { for (let i = 0; i < size; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } };
  const make = () => {
    const moulds = Object.fromEntries((Object.keys(kinds) as FireworkKind[]).map((kind) => {
      const array = gl.createVertexArray(), buffer = gl.createBuffer();
      gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, mould(kind), gl.STATIC_DRAW);
      rowsOf(2);
      for (const i of [0, 1]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      return [kind, array];
    })) as Record<FireworkKind, WebGLVertexArrayObject>;
    const array = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, rows.byteLength, gl.DYNAMIC_DRAW); rowsOf(3);
    gl.enable(gl.BLEND);
    return {
      moulds, array, buffer,
      stars: build(burst, burstPaint, ['screen', 'centre', 'radius', 'age', 'drag', 'fall', 'tail', 'wide', 'dot', 'turned', 'part', 'glitter', 'light', 'hot', 'ink', 'heart', 'ember', 'turns', 'pops', 'wind', 'linger']),
      rest: build(loose, loosePaint, ['screen', 'DOT']),
    };
  };
  const SPAN = 12, MOST = 512, rows = new Float32Array(SPAN * MOST);
  let have = make(), count = 0;
  const lost = (event: Event) => event.preventDefault(), back = () => { have = make(); };
  canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
  const row = (...one: number[]) => { if (count < MOST) rows.set(one, SPAN * count++); };
  const cover = ({ box, corner, share, to }: Cover) => row(box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, Math.min(corner, box.width / 2, box.height / 2), to === 'left' ? 1 : to === 'right' ? 2 : to === 'top' ? 3 : 4, 0, to ? 2 : 1, 0, 0, 0, share);
  const streak = (x: number, y: number, vx: number, vy: number, r: number, long: number, ink: Rgb, much: number) => { const speed = Math.hypot(vx, vy) || 1; row(x, y, r, r + long, vy / speed, vx / speed, 0, 0, ...ink, much); };

  return {
    /** What burns, and then what stands in front of it: `page` is what stands on the page, `over` the glass on top of that. */
    draw(show: Fireworks, page: Cover[], over: Cover[], density: number) {
      if (gl.isContextLost()) return;
      const { width, height } = show, wide = Math.round(width * density), high = Math.round(height * density);
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      gl.viewport(0, 0, wide, high); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const thick = Math.max(0.7, Math.min(1.3, Math.min(height, 1.35 * width) / 720));
      const { stars, rest } = have;
      gl.useProgram(stars.program); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform2f(stars.at.screen!, width, height); gl.uniform1f(stars.at.dot!, 1 / density);
      gl.uniform3f(stars.at.hot!, ...colours.hot);
      for (const shell of show.shells) if (shell.age >= 0) one(stars, shell, thick);

      count = 0;
      const life = ({ left, of }: { left: number; of: number }) => Math.min(1, left * 2.2, (of - left) * 12 + 0.2);
      const loosely = (front: boolean) => { for (const spark of show.sparks) if (spark.front === front) streak(spark.x, spark.y, spark.vx, spark.vy, spark.r * 1.5, Math.hypot(spark.vx, spark.vy) * 0.012, colours[spark.ink], life(spark) * (0.55 + 0.45 * Math.sin(spark.turn * 9 + spark.left * 31))); };
      for (const shell of show.shells) if (shell.age < 0 && shell.age > -RISE) {
        const foot = height + 20, now = rising(shell, shell.age, foot), was = rising(shell, shell.age - 0.02, foot), vx = (now.x - was.x) / 0.02, vy = (now.y - was.y) / 0.02;
        streak(now.x, now.y, vx, vy, 1.5, Math.hypot(vx, vy) * 0.03, colours.gold, 0.9 * Math.min(1, -shell.age * 9));
      }
      loosely(false);
      const first = count;
      for (const one of page) cover(one);
      const second = count;
      loosely(true);
      const third = count;
      for (const one of over) cover(one);
      gl.useProgram(rest.program); gl.bindVertexArray(have.array); gl.bindBuffer(gl.ARRAY_BUFFER, have.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, rows, 0, count * SPAN);
      gl.uniform2f(rest.at.screen!, width, height); gl.uniform1f(rest.at.DOT!, 1 / density);
      for (const [from, to, takes] of [[0, first, false], [first, second, true], [second, third, false], [third, count, true]] as const) {
        if (to === from) continue;
        for (const i of [0, 1, 2]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, SPAN * 4, from * SPAN * 4 + i * 16);
        if (takes) gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
      }
    },
    stop() {
      canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back);
      closeCard(gl);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };

  function one({ at }: ReturnType<typeof build>, shell: Shell, thick: number) {
    const { drag, fall, tail, glitter, stars, wide, pops } = kinds[shell.kind], ink = colours[shell.ink];
    gl!.bindVertexArray(have.moulds[shell.kind]);
    gl!.uniform2f(at.centre!, shell.x, shell.y); gl!.uniform1f(at.radius!, shell.radius); gl!.uniform1f(at.age!, shell.age);
    gl!.uniform1f(at.drag!, drag); gl!.uniform1f(at.fall!, fall * shell.air.gravity); gl!.uniform1f(at.wind!, shell.air.wind); gl!.uniform1f(at.linger!, shell.air.linger); gl!.uniform1f(at.tail!, tail); gl!.uniform1f(at.glitter!, glitter);
    gl!.uniform2f(at.turned!, shell.spin, shell.tilt); gl!.uniform3f(at.ink!, ...ink); gl!.uniform3f(at.heart!, ...colours[shell.heart]);
    // Gold and silver burn out orange, and the others darker in their own colour.
    if (shell.ink === 'gold' || shell.ink === 'silver') gl!.uniform3f(at.ember!, colours.gold[0] * 0.6, colours.gold[1] * 0.3, colours.gold[2] * 0.25); else gl!.uniform3f(at.ember!, ink[0] * 0.6, ink[1] * 0.6, ink[2] * 0.6);
    gl!.uniform1f(at.wide!, thick * wide); gl!.uniform1f(at.turns!, Number(shell.turns)); gl!.uniform1f(at.pops!, pops);
    gl!.uniform1f(at.light!, lightOf(shell));
    gl!.uniform1i(at.part!, 2); gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, 1);
    gl!.uniform1i(at.part!, 0); gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 2 * STEPS + 2, stars);
    gl!.uniform1i(at.part!, 1); gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, stars);
  }
}
