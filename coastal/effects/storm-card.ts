import { cloudy, coarse, whole } from './coarse';
import type { EffectInk } from './inks';
import { loose, onCard, program, rowsOf, type Rgb } from './loose';
import type { Cover } from './marks';
import { burns, FALL, lightOf, STRETCH, type Storm } from './storm';

/** The most strikes it shows at once. They never come so close that there are more. */
const MOST = 2;
const top = `#version 300 es
precision highp float; uniform vec2 screen; uniform float low; out vec2 at;
void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * vec2(screen.x, low); gl_Position = vec4((at / screen * 2. - 1.) * vec2(1., -1.), 0., 1.); }`;
const clouds = `#version 300 es
precision highp float; precision highp int;
in vec2 at; uniform float time, drift, hangs, much, dark; uniform vec3 ink, ground; uniform vec4 strike[${MOST}]; uniform vec3 inks[${MOST}]; out vec4 colour;
${cloudy}
void main() {
  // Wide and flat, and folded into itself. The folds go by a little slower, so it turns over on its way.
  float down = at.y / hangs; vec2 q = vec2((at.x - drift) * .72, at.y * 1.25) / 230., slow = q + vec2(drift * .25 * .72 / 230., 0.);
  vec2 fold = vec2(cloud(slow * .9 + vec2(0., time * .03), 2), cloud(slow * .9 + vec2(5.2, -time * .022), 2));
  vec2 to = q + 1.15 * fold + vec2(0., time * .012); float v = cloud(to, 5);
  // How it swells: brighter where it turns up, dark where it turns under.
  float round_ = clamp(.5 + 3.4 * (v - cloud(to + vec2(.05, .2), 3)), 0., 1.);
  // Whole at the top, and torn along its foot.
  float thick = smoothstep(.0, .42, v * 1.25 + .5 - down * 1.12);
  float relief = smoothstep(.3, .7, v), folds = round_;
  vec3 paint = mix(ground, ink, .02 + .2 * folds * (.35 + .65 * relief));
  float alpha = thick * (.7 + .28 * relief) * dark;
  // Light in it comes through where it is thin, and stops at a fold.
  for (int i = 0; i < ${MOST}; i++) {
    vec2 far = (at - strike[i].xy) / strike[i].z * vec2(1., 1.5); float light = strike[i].w * exp(-dot(far, far));
    paint += mix(inks[i], ink, .35) * light * (.1 + 1.25 * folds * (.3 + .7 * relief)); alpha += (1. - alpha) * light * thick * .3;
  }
  colour = vec4(min(paint, 1.) * alpha, alpha) * much;
}`;
const place = `#version 300 es
precision highp float; layout(location=0) in vec4 way; layout(location=1) in vec4 stuff; uniform vec2 screen; uniform float down; out vec2 at; flat out vec4 line; flat out vec4 of;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., mid = (way.xy + way.zw) * .5, along = way.zw - way.xy; float far = max(length(along), .001); along /= far;
  line = way; of = stuff;
  at = mid + along * corner.x * (far * .5 + stuff.w) + vec2(-along.y, along.x) * corner.y * stuff.w;
  gl_Position = stuff.y > down ? vec4(-2., -2., 0., 1.) : vec4((at / screen * 2. - 1.) * vec2(1., -1.), 0., 1.);
}`;
const bolt = `#version 300 es
precision highp float; in vec2 at; flat in vec4 line; flat in vec4 of; uniform vec3 hot, ink; uniform float much, dot_; out vec4 colour;
void main() {
  vec2 p = at - line.xy, way = line.zw - line.xy; p -= way * clamp(dot(p, way) / max(dot(way, way), .001), 0., 1.);
  float far = length(p), core = clamp((of.x - far) / dot_ + .5, 0., 1.), edge = max(0., 1. - far / of.w);
  float glow = edge * edge * (.5 * exp(-far / (2. + 1.6 * of.x)) + .2 * exp(-far / (.3 * of.w)));
  vec3 light = max(hot * core, ink * glow) * min(1., much * of.z * 1.35);
  colour = vec4(light, max(light.r, max(light.g, light.b)));
}`;
const flash = `#version 300 es
precision highp float; in vec2 at; uniform vec2 screen, source; uniform vec3 ink; uniform float much; out vec4 colour;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = vec2(at.x, 1. - at.y) * screen - source; float far = length(p * vec2(.8, 1.)) / max(screen.x, screen.y);
  vec3 light = max(ink * much * (.05 + .16 * exp(-far * far * 5.)) + (hash(gl_FragCoord.xy) - .5) / 255., 0.);
  colour = vec4(light, max(light.r, max(light.g, light.b)));
}`;

/** Draws the clouds and the lightning on a canvas of its own. Nothing without WebGL 2. */
export function stormCard(canvas: HTMLCanvasElement, colours: Record<EffectInk, Rgb>, ground: Rgb) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return;
  const make = () => {
    const array = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); rowsOf(gl, 2);
    for (const i of [0, 1]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRETCH * 4, i * 16);
    gl.enable(gl.BLEND);
    return {
      array, buffer, held: undefined as Float32Array | undefined, few: coarse(gl), rest: loose(gl),
      sky: program(gl, top, clouds, ['screen', 'low', 'time', 'drift', 'hangs', 'much', 'dark', 'ink', 'ground', 'strike', 'inks']),
      bolts: program(gl, place, bolt, ['screen', 'down', 'hot', 'ink', 'much', 'dot_']), flash: program(gl, whole, flash, ['screen', 'source', 'ink', 'much']),
    };
  };
  let have = make(), turn = false, stood = 0;
  const card = onCard(canvas, gl, () => { have = make(); stood = -1; }), strikes = new Float32Array(4 * MOST), inks = new Float32Array(3 * MOST);

  return {
    /** Lightning, the clouds in front of it, what stands on the `page` in front of both, the light it throws on all that, and then the glass. */
    draw(storm: Storm, page: Cover[], over: Cover[], density: number) {
      if (gl.isContextLost()) return;
      const { width, height } = storm, wide = Math.round(width * density), high = Math.round(height * density), now = storm.strikes.slice(-MOST), low = Math.min(height, storm.hangs * 1.7);
      const sized = canvas.width !== wide || canvas.height !== high;
      if (sized) { canvas.width = wide; canvas.height = high; }
      const { array, buffer, few, rest, sky, bolts, flash } = have;
      gl.clearColor(0, 0, 0, 0);
      turn = !turn;
      // Clouds are so slow and soft that every other picture does, but for the light in them. In between nothing is drawn at all, unless what stands in front has moved.
      let stands = 0;
      for (const all of [page, over]) for (const { box, share } of all) stands = (stands * 31 + box.x + 7 * box.y + 13 * box.width + 17 * box.height + 1000 * share) % 1e9;
      if (!turn && !sized && !now.length && stands === stood) return;
      stood = stands;
      if (storm.clouds && (turn || sized || now.length)) {
        strikes.fill(0);
        now.forEach((strike, i) => { strikes.set([strike.x, strike.y, 0.3 * Math.max(width, height), lightOf(strike)], 4 * i); inks.set(colours[strike.ink], 3 * i); });
        for (let i = now.length; i < MOST; i++) strikes[4 * i + 2] = 1;
        few.begin(width, height);
        gl.useProgram(sky.program); gl.bindVertexArray(null);
        gl.uniform2f(sky.at.screen!, width, height); gl.uniform1f(sky.at.low!, low); gl.uniform1f(sky.at.time!, storm.now); gl.uniform1f(sky.at.drift!, storm.drift); gl.uniform1f(sky.at.hangs!, storm.hangs);
        gl.uniform1f(sky.at.much!, storm.here); gl.uniform1f(sky.at.dark!, Math.min(1, 0.45 + 0.75 * storm.clouds)); gl.uniform3f(sky.at.ink!, ...colours.silver); gl.uniform3f(sky.at.ground!, ...ground);
        gl.uniform4fv(sky.at.strike!, strikes); gl.uniform3fv(sky.at.inks!, inks);
        gl.blendFunc(gl.ONE, gl.ZERO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      few.end(wide, high); gl.clear(gl.COLOR_BUFFER_BIT);
      for (const strike of now) if (strike.bolt && burns(strike) > 0.003) {
        gl.useProgram(bolts.program); gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        if (have.held !== strike.bolt) { have.held = strike.bolt; gl.bufferData(gl.ARRAY_BUFFER, strike.bolt, gl.DYNAMIC_DRAW); }
        gl.uniform2f(bolts.at.screen!, width, height); gl.uniform1f(bolts.at.down!, strike.age / FALL); gl.uniform3f(bolts.at.hot!, ...colours.silver); gl.uniform3f(bolts.at.ink!, ...colours[strike.ink]);
        gl.uniform1f(bolts.at.much!, burns(strike) * storm.here); gl.uniform1f(bolts.at.dot_!, 1 / density);
        // Where stretches meet, the brighter one counts, or every joint would be a bead.
        gl.blendEquation(gl.MAX); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, strike.bolt.length / STRETCH); gl.blendEquation(gl.FUNC_ADD);
      }
      if (storm.clouds) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, high - Math.ceil(low * density), wide, Math.ceil(low * density)); few.spread(); gl.disable(gl.SCISSOR_TEST); }
      rest.clear(); for (const one of page) rest.cover(one); rest.draw(width, height, density);
      for (const strike of now) {
        const light = lightOf(strike) * storm.here;
        if (light < 0.01) continue;
        gl.useProgram(flash.program); gl.bindVertexArray(null); gl.uniform2f(flash.at.screen!, width, height); gl.uniform2f(flash.at.source!, strike.x, strike.y); gl.uniform3f(flash.at.ink!, ...colours[strike.ink]); gl.uniform1f(flash.at.much!, light);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      rest.clear();
      // Glass is clear, so a little of it is seen through it. The labels on it stay easy to read.
      for (const one of over) rest.cover({ ...one, share: 0.82 * one.share });
      rest.draw(width, height, density);
    },
    stop: card.stop,
  };
}
