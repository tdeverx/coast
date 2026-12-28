import { closeCard, openCard } from '../materials/liquid-glass/vendor/scene/cards';
import { SPAN, type Marks } from './marks';

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c;
uniform vec2 screen;
out vec2 at; flat out vec4 box; flat out vec4 more; flat out vec4 kind; out vec3 snow;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 place;
  box = a; more = b; kind = c; snow = vec3(0.);
  if (c.x == 4.) {
    float base = mix(a.z, a.w, corner.x), high = mix(b.x, b.y, corner.x);
    // At least a hair over the edge it lies on, so nothing shows between them, and room for its shade under that.
    float over = 1.5 + mix(b.z, b.w, corner.x), y = mix(base - high - 1., base + over + 4., corner.y);
    place = vec2(mix(a.x, a.y, corner.x), y);
    snow = vec3(high, y - (base - high), over);
    at = vec2(0.);
  } else {
    at = (corner * 2. - 1.) * (a.zw + (c.x >= 5. ? 1. : 1.5));
    place = a.xy + (c.x >= 5. ? at : mat2(b.x, -b.y, b.y, b.x) * at);
  }
  gl_Position = vec4((place / screen * 2. - 1.) * vec2(1., -1.), 0., 1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 at; flat in vec4 box; flat in vec4 more; flat in vec4 kind; in vec3 snow;
uniform vec3 ink; uniform vec3 canvas; uniform float dot;
out vec4 colour;
float rounded(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_ + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
float edge(float far) { return clamp(.5 - far / dot, 0., 1.); }
void main() {
  float alpha = kind.y; vec3 paint = ink; int shape = int(kind.x);
  if (shape == 0) {
    float far = length(at) / box.z, soft = max(more.z, dot / box.z);
    alpha *= 1. - smoothstep(1. - soft, 1. + .4 * soft, far);
  } else if (shape == 1) {
    // Bright at the head, and nothing left of it at the tail.
    alpha *= edge(rounded(at, box.zw, box.z)) * mix(.05, 1., smoothstep(-1., 1., at.y / box.w));
  } else if (shape == 2) {
    // A drop turns what is behind it upside down: dark above, light below, and a glint.
    vec2 p = at / box.zw; float far = length(p);
    float light = smoothstep(-.5, .95, p.y), glint = 1. - smoothstep(.12, .42, length(p - vec2(-.32, -.38)));
    paint = mix(canvas, ink, clamp(light + glint, 0., 1.));
    alpha *= edge((far - 1.) * box.z) * clamp(.22 + .5 * light * far + glint, 0., 1.);
  } else if (shape == 3) {
    alpha *= edge(rounded(at, box.zw, min(box.z, box.w))) * smoothstep(-1., .9, at.y / box.w) * (.55 + .45 * abs(at.x / box.z));
  } else if (shape == 4) {
    // Lit from above, and a little in its own shade where it lies.
    float thick = snow.x + snow.z, under = snow.y - thick, there = alpha * smoothstep(0., 1.2, snow.x);
    alpha = there * clamp(snow.y / dot + .5, 0., 1.) * clamp(-under / dot, 0., 1.);
    paint = mix(ink, canvas, .05 * smoothstep(0., 2.5, snow.y) + .22 * smoothstep(.3, 1., snow.y / thick) * smoothstep(2., 9., thick));
    // What hangs over throws a little shade on what is under it.
    float shade = there * .4 * smoothstep(0., 3., snow.z - 1.5) * (1. - smoothstep(0., 4., under)) * (1. - alpha) * step(0., under + dot);
    colour = vec4(paint * alpha + canvas * shade, alpha + shade);
    return;
  } else if (shape == 5) {
    alpha *= edge(rounded(at, box.zw, more.x));
  } else {
    vec2 p = at / box.zw * .5 + .5; int to = int(more.y);
    float along = to == 1 ? 1. - p.x : to == 2 ? p.x : to == 3 ? 1. - p.y : p.y;
    alpha *= smoothstep(0., .2, along);
  }
  colour = vec4(paint * alpha, alpha);
}`;

type Ink = readonly [number, number, number];
/** Draws the marks on a canvas of its own. Nothing without WebGL 2. */
export function weatherCard(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return;
  openCard(gl);
  const make = () => {
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader); gl.deleteShader(shader);
    }
    gl.linkProgram(program); gl.useProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`weather: ${gl.getProgramInfoLog(program)}`);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const i of [0, 1, 2]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.enable(gl.BLEND);
    const place = (name: string) => gl.getUniformLocation(program, name);
    return { screen: place('screen'), ink: place('ink'), canvas: place('canvas'), dot: place('dot') };
  };
  let places = make(), room = 0;
  const lost = (event: Event) => event.preventDefault(), back = () => { room = 0; places = make(); };
  canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
  return {
    draw(marks: Marks, width: number, height: number, density: number, ink: Ink, ground: Ink) {
      if (gl.isContextLost()) return;
      const wide = Math.round(width * density), high = Math.round(height * density);
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      gl.viewport(0, 0, wide, high);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!marks.count) return;
      gl.uniform2f(places.screen, width, height); gl.uniform1f(places.dot, 1 / density);
      gl.uniform3f(places.ink, ...ink); gl.uniform3f(places.canvas, ...ground);
      if (room < marks.data.byteLength) { room = marks.data.byteLength; gl.bufferData(gl.ARRAY_BUFFER, room, gl.DYNAMIC_DRAW); }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, marks.data, 0, marks.count * SPAN);
      for (const { from, to, takes } of marks.runs) {
        for (const i of [0, 1, 2]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, SPAN * 4, from * SPAN * 4 + i * 16);
        if (takes) gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
      }
    },
    stop() {
      canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back);
      closeCard(gl);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
