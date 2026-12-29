import type { Fog } from './fog';
import { swirls, whole } from './fog-swirl';
import type { EffectInk } from './inks';
import { loose, onCard, program, rowsOf, type Rgb } from './loose';
import type { Cover } from './marks';

/** Fog has no edges, so it is worked out in few points and spread over the screen: one for so many px each way. */
const COARSE = 6, CARDS = 96, INKS = 9;
const place = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec4 box; uniform vec2 screen; uniform int part; out vec2 at; flat out vec4 card;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1); card = box;
  // All of it, a card with some room round it, or the stretch along the top of one.
  vec4 to = part == 0 ? vec4(0., 0., screen) : part == 1 ? box + vec4(-24., -24., 48., 48.) : vec4(box.x - 40., box.y - 44., box.z + 80., 100.);
  at = to.xy + corner * to.zw;
  gl_Position = vec4((at / screen * 2. - 1.) * vec2(1., -1.), 0., 1.);
}`;
const paint = `#version 300 es
precision highp float; precision highp int;
in vec2 at; flat in vec4 card;
uniform int part, many; uniform vec2 screen; uniform float time, drift, size, much, rises; uniform sampler2D swirl; uniform float stirred; uniform vec3 inks[${INKS}];
out vec4 colour;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float cloud(vec2 p, int fine) { float v = 0., a = .5, all = 0.; for (int i = 0; i < fine; i++) { v += a * noise(p); all += a; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.; a *= .5; } return v / all; }
/* A bank of it: wide and low, folded into itself, and slowly turning over. */
float bank(vec2 p, float wide, float pace, float seed) {
  vec2 q = vec2((p.x - drift * pace) * .5, p.y) / (wide * size) + seed;
  vec2 fold = vec2(cloud(q * .8 + vec2(0., time * .035), 2), cloud(q * .8 + vec2(5.2, -time * .028), 2));
  return cloud(q + 1.5 * fold + vec2(0., time * .02), 4);
}
/* Fog comes neither from far, or a thick bank would land in the clear, nor from beyond the edge of the screen, where nobody saw how thick it was. */
vec2 within(vec2 taken) { vec2 most = max(min(vec2(140.), .6 * mix(screen - at, at, step(0., taken))), 1.); return taken / sqrt(1. + taken * taken / (most * most)); }
float rounded(vec2 p, vec4 box, float r) { vec2 q = abs(p - box.xy - box.zw * .5) - box.zw * .5 + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
/* How thick it is on the page, and how far into a near bank. Far banks go as far up as it goes, nearer ones lie low down, and the finest strands over those. */
vec2 lying(vec2 p, float down) {
  float near = bank(p, 210., 1., 0.), far = bank(p, 400., .55, 31.);
  float lies = smoothstep(1. - rises, 1. - rises * .1 + .12, down), high = smoothstep(1. - 1.7 * rises, 1. - .3 * rises, down);
  return vec2(.5 * high * smoothstep(.4, .82, far) + lies * (.12 + .62 * smoothstep(.38, .78, near)) + .3 * high * smoothstep(.16, .0, abs(near - far - .02)) * smoothstep(.42, .62, far), near);
}
void main() {
  if (part == 1) { colour = vec4(0., 0., 0., 1. - .62 * smoothstep(10., -16., rounded(at, card, 20.))); return; }
  // Where the fog that is here now came from, and how thin it was swept.
  vec3 taken = stirred > 0. ? texture(swirl, at / screen).xyz : vec3(0.); vec2 p = at - within(taken.xy);
  // It takes its shape along, but how thick it can be goes mostly by where it is now: up in the clear it comes apart.
  float down = mix(at.y, p.y, .3) / screen.y, thick, near;
  if (part == 0) {
    vec2 now = lying(p, down);
    // Stirred up it stays about as thick as it was there, and only part of what a thick bank brings shows in the clear.
    if (dot(taken.xy, taken.xy) > 4.) { vec2 was = lying(at, at.y / screen.y), more = max(now - was, 0.); now = min(now, was) + more / (1. + more / vec2(.42, .3)); }
    thick = now.x; near = now.y;
  } else {
    near = bank(p, 210., 1., 0.);
    float lies = smoothstep(1. - rises, 1. - rises * .1 + .12, down);
    // What lies on a card: thickest along its edge, and running down over it here and there.
    float under = at.y - card.y, side = smoothstep(-40., 24., at.x - card.x) * smoothstep(-40., 24., card.x + card.z - at.x);
    thick = side * (under < 0. ? smoothstep(-40., 0., under) : smoothstep(12. + 44. * near, 0., under)) * smoothstep(.3, .75, near) * .5 * smoothstep(.0, .3, lies + .12);
  }
  thick *= 1. - .85 * taken.z;
  vec3 ink = inks[0];
  if (many > 1) { float which = clamp(cloud(vec2(p.x - drift * .7, p.y) / (520. * size) + 71., 3) * 1.9 - .45, 0., .999) * float(many); int one = int(which); ink = mix(inks[one], inks[(one + 1) % many], smoothstep(.55, 1., fract(which))); }
  float alpha = clamp(thick * much, 0., .9);
  // The thick of it is brighter, as if light came through from above.
  colour = vec4(ink * (.42 + .55 * smoothstep(.25, .8, near)) * alpha, alpha);
  colour += (hash(at + fract(time)) - .5) / 255. * step(.004, alpha);
}`;
const spreadPaint = `#version 300 es
precision highp float; in vec2 at; uniform sampler2D fog; uniform vec2 texel; out vec4 colour;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  // Four looks beside each other round off the few points it was worked out in. A hair of noise, or so soft a thing shows its steps.
  colour = .25 * (texture(fog, at + texel * vec2(-.5, -.25)) + texture(fog, at + texel * vec2(.25, -.5)) + texture(fog, at + texel * vec2(.5, .25)) + texture(fog, at + texel * vec2(-.25, .5)));
  colour += (hash(gl_FragCoord.xy) - .5) / 255. * step(.004, colour.a);
}`;

/** Draws it on a canvas of its own. Nothing without WebGL 2. */
export function fogCard(canvas: HTMLCanvasElement, colours: Record<EffectInk, Rgb>) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return;
  const cards = new Float32Array(4 * CARDS), inks = new Float32Array(3 * INKS);
  const make = () => {
    const array = gl.createVertexArray(), buffer = gl.createBuffer(), picture = gl.createTexture(), into = gl.createFramebuffer();
    gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, cards.byteLength, gl.DYNAMIC_DRAW); rowsOf(gl, 1);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, picture);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.BLEND);
    return { array, buffer, picture, into, wide: 0, high: 0, rest: loose(gl), all: program(gl, whole, spreadPaint, ['fog', 'texel']), bank: program(gl, place, paint, ['screen', 'part', 'many', 'time', 'drift', 'size', 'much', 'rises', 'swirl', 'stirred', 'inks']), swirl: swirls(gl) };
  };
  let have = make();
  const card = onCard(canvas, gl, () => { have = make(); });

  return {
    /** The fog, thinner over what stands on the `page` and lying along the top of it, and then the glass that takes it away. */
    draw(fog: Fog, time: number, page: Cover[], over: Cover[], density: number) {
      if (gl.isContextLost()) return;
      const { width, height } = fog, wide = Math.round(width * density), high = Math.round(height * density), few = Math.ceil(width / COARSE), low = Math.ceil(height / COARSE);
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      const { array, buffer, picture, into, bank: { program: bank, at }, all, rest, swirl } = have;
      gl.clearColor(0, 0, 0, 0);
      const taken = swirl?.step(fog, time);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      if (have.wide !== few || have.high !== low) { have.wide = few; have.high = low; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, few, low, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }

      const many = Math.min(page.length, CARDS);
      for (let i = 0; i < many; i++) { const { x, y, width, height } = page[i]!.box; cards.set([x, y, width, height], 4 * i); }
      fog.inks.forEach((ink, i) => { if (i < INKS) inks.set(colours[ink], 3 * i); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.viewport(0, 0, few, low); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(bank); gl.bindTexture(gl.TEXTURE_2D, taken ?? null); gl.uniform1f(at.stirred!, taken ? 1 : 0); gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cards, 0, 4 * many);
      gl.uniform2f(at.screen!, width, height); gl.uniform1i(at.many!, Math.min(fog.inks.length, INKS)); gl.uniform1f(at.time!, fog.now); gl.uniform1f(at.drift!, fog.drift); gl.uniform1f(at.size!, fog.size);
      gl.uniform1f(at.much!, 0.98 * fog.strength * fog.here); gl.uniform1f(at.rises!, fog.rises); gl.uniform3fv(at.inks!, inks);
      const lay = (part: number, count: number) => { if (!count) return; gl.uniform1i(at.part!, part); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); };
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); lay(0, 1);
      gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); lay(1, many);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); lay(2, many);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, wide, high); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(all.program); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, picture); gl.uniform2f(all.at.texel!, 1 / few, 1 / low); gl.blendFunc(gl.ONE, gl.ZERO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rest.clear();
      // Glass is clear, so a little of it is seen through it. The labels on it stay easy to read.
      for (const one of over) rest.cover({ ...one, share: 0.82 * one.share });
      rest.draw(width, height, density);
    },
    stop: card.stop,
  };
}
