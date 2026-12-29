import { closeCard, openCard } from '../materials/liquid-glass/vendor/scene/cards';
import type { Cover } from './marks';

export type Rgb = readonly [number, number, number];
export type Program = { program: WebGLProgram; at: Record<string, WebGLUniformLocation | null> };

/** Both halves of a shader put together, with the names it wants to be told. */
export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string, names: string[]): Program {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`effects: ${gl.getShaderInfoLog(shader)}`);
    gl.attachShader(program, shader); gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`effects: ${gl.getProgramInfoLog(program)}`);
  return { program, at: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) };
}
/** The first ones of what it is told change with each thing it draws, not with each corner. */
export const rowsOf = (gl: WebGL2RenderingContext, size: number) => { for (let i = 0; i < size; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } };

/** Keeps a canvas and its card together: when the browser takes the card away and gives it back, `again` makes everything anew. */
export function onCard(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, again: () => void) {
  openCard(gl);
  const lost = (event: Event) => event.preventDefault();
  canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', again);
  return {
    stop() {
      canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', again);
      closeCard(gl);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

const vertex = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c;
uniform vec2 screen; out vec2 at; flat out vec4 box; flat out vec4 more; flat out vec4 paint;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  box = a; more = b; paint = c; at = corner * (a.zw + 1.);
  vec2 spot = a.xy + (b.w > 0. ? at : mat2(b.x, -b.y, b.y, b.x) * at);
  gl_Position = vec4((spot / screen * 2. - 1.) * vec2(1., -1.), 0., 1.);
}`;
const paint = `#version 300 es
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

const SPAN = 12, MOST = 512;
/** Loose sparks, and what stands in front of an effect and takes it away, painted in the order they are said. */
export function loose(gl: WebGL2RenderingContext) {
  const { program: shader, at } = program(gl, vertex, paint, ['screen', 'DOT']), array = gl.createVertexArray(), buffer = gl.createBuffer(), rows = new Float32Array(SPAN * MOST);
  gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, rows.byteLength, gl.DYNAMIC_DRAW); rowsOf(gl, 3);
  let count = 0, runs: { from: number; to: number; takes: boolean }[] = [];
  const row = (takes: boolean, ...one: number[]) => {
    if (count >= MOST) return;
    rows.set(one, SPAN * count++);
    const last = runs.at(-1);
    if (last?.takes === takes) last.to = count; else runs.push({ from: count - 1, to: count, takes });
  };
  return {
    clear() { count = 0; runs = []; },
    /** A spark on its way, this thick and with a tail this long. */
    streak(x: number, y: number, vx: number, vy: number, r: number, long: number, ink: Rgb, much: number) { const speed = Math.hypot(vx, vy) || 1; row(false, x, y, r, r + long, vy / speed, vx / speed, 0, 0, ...ink, much); },
    cover({ box, corner, share, to }: Cover) { row(true, box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, Math.min(corner, box.width / 2, box.height / 2), to === 'left' ? 1 : to === 'right' ? 2 : to === 'top' ? 3 : 4, 0, to ? 2 : 1, 0, 0, 0, share); },
    draw(width: number, height: number, density: number) {
      gl.useProgram(shader); gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, rows, 0, count * SPAN);
      gl.uniform2f(at.screen!, width, height); gl.uniform1f(at.DOT!, 1 / density);
      for (const { from, to, takes } of runs) {
        for (const i of [0, 1, 2]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, SPAN * 4, from * SPAN * 4 + i * 16);
        if (takes) gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
      }
    },
  };
}
