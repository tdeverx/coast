import type { Fog } from './fog';
import { program } from './loose';

/** Fills all of what is drawn into. */
export const whole = `#version 300 es
precision highp float; out vec2 at; void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(at * 2. - 1., 0., 1.); }`;
/**
 * Air that is pushed, in a grid over the screen: how fast it moves in each spot, in px a second. It gives way round what pushes it, so it
 * curls in behind. `carried` is how far that has taken the fog, in px, and how thin it was swept there, or how thick below 0. The first row is the top of the screen.
 */
const paint = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 at; uniform int part; uniform vec2 screen, cell; uniform sampler2D flow, other; uniform float dt, pace, keep; uniform vec4 path; uniform vec3 push; out vec4 colour;
vec2 v(vec2 off) { return texture(flow, at + off * cell).xy; }
float o(vec2 off) { return texture(other, at + off * cell).x; }
const vec2 X = vec2(1., 0.), Y = vec2(0., 1.);
/* How close this spot is to the way the pointer took since the last picture. */
float near(float wide) { vec2 p = at * screen - path.xy, way = path.zw - path.xy; p -= way * clamp(dot(p, way) / max(dot(way, way), .001), 0., 1.); return exp(-dot(p, p) / (wide * wide)); }
void main() {
  vec2 size = cell * screen;
  if (part == 0) { colour = vec4((v(X).y - v(-X).y) / (2. * size.x) - (v(Y).x - v(-Y).x) / (2. * size.y), 0., 0., 1.); return; }
  if (part == 1) {
    vec2 now = v(vec2(0.)), next = texture(flow, at - (now + vec2(pace, 0.)) * dt / screen).xy;
    // Small curls die first in so coarse a grid, so each is given back a little of its spin.
    float spin = o(vec2(0.)); vec2 edge = vec2(abs(o(X)) - abs(o(-X)), abs(o(Y)) - abs(o(-Y)));
    edge /= length(edge) + .02;
    next += dt * 6.5 * size.x * spin * vec2(edge.y, -edge.x);
    next = next * exp(-dt * .75 * keep) + (push.xy - next) * push.z * near(26.);
    colour = vec4(clamp(next, -1500., 1500.), 0., 1.); return;
  }
  if (part == 2) { colour = vec4((v(X).x - v(-X).x) / (2. * size.x) + (v(Y).y - v(-Y).y) / (2. * size.y), 0., 0., 1.); return; }
  if (part == 3) { float s = size.x * size.x; colour = vec4(clamp((o(X) + o(-X) + o(Y) + o(-Y) - s * texture(flow, at).x) * .25, -6e4, 6e4), 0., 0., 1.); return; }
  if (part == 4) { colour = vec4(v(vec2(0.)) - vec2(o(X) - o(-X), o(Y) - o(-Y)) / (2. * size), 0., 1.); return; }
  vec2 now = v(vec2(0.)); vec4 was = texture(other, at - (now + vec2(pace, 0.)) * dt / screen);
  vec2 far = (was.xy + now * dt) * exp(-dt * .42 * keep);
  // Thinner where the pointer went, and thicker beside that: what it swept away piles up there, and the curls show.
  float mid = near(18.), thin = clamp(was.z * exp(-dt * .5 * keep) + push.z * (.22 * mid - .11 * (near(52.) - mid)), -.7, .8);
  colour = vec4(far, thin, 1.);
}`;
/** How often it looks for a flow that neither piles up nor leaves a hole. */
const ROUNDS = 10;

/** Works that out while something stirs it, and sleeps the rest of the time. Nothing on a card that cannot keep such fine numbers: fog is then only not stirred. */
export function swirls(gl: WebGL2RenderingContext) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return;
  const { program: shader, at } = program(gl, whole, paint, ['part', 'screen', 'cell', 'flow', 'other', 'dt', 'pace', 'keep', 'path', 'push']);
  const make = () => {
    const picture = gl.createTexture()!, into = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, picture);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
    return { picture, into };
  };
  type Grid = ReturnType<typeof make>;
  const spare = make();
  let flow = make(), carried = make(), press = make(), held = make(), wide = 0, high = 0, still = true;
  const into = ({ into }: Grid, part: number, first: Grid, second: Grid) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.uniform1i(at.part!, part);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, second.picture); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, first.picture);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const clear = () => { for (const { into } of [flow, carried, press, spare, held]) { gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.clear(gl.COLOR_BUFFER_BIT); } still = true; };
  return {
    /** One step on. Gives back where the fog was taken, or nothing while it lies still. */
    step(fog: Fog, dt: number): WebGLTexture | undefined {
      const size = Math.max(9, Math.max(fog.width, fog.height) / 170), w = Math.ceil(fog.width / size), h = Math.ceil(fog.height / size);
      if (w !== wide || h !== high) {
        wide = w; high = h;
        for (const { picture } of [flow, carried, press, spare, held]) { gl.bindTexture(gl.TEXTURE_2D, picture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); }
        clear();
      }
      const push = fog.pushed();
      if (!fog.stirred) { if (!still) clear(); return; }
      still = false;
      gl.disable(gl.BLEND); gl.viewport(0, 0, w, h); gl.useProgram(shader); gl.bindVertexArray(null);
      gl.uniform1i(at.flow!, 0); gl.uniform1i(at.other!, 1); gl.uniform2f(at.screen!, fog.width, fog.height); gl.uniform2f(at.cell!, 1 / w, 1 / h);
      gl.uniform1f(at.dt!, dt); gl.uniform1f(at.pace!, fog.pace); gl.uniform1f(at.keep!, 1 / fog.linger);
      gl.uniform4f(at.path!, push?.fromX ?? 0, push?.fromY ?? 0, push?.x ?? 0, push?.y ?? 0); gl.uniform3f(at.push!, push?.vx ?? 0, push?.vy ?? 0, push?.much ?? 0);
      into(spare, 0, flow, flow);
      into(held, 1, flow, spare); [flow, held] = [held, flow];
      into(spare, 2, flow, flow);
      for (let i = 0; i < ROUNDS; i++) { into(held, 3, spare, press); [press, held] = [held, press]; }
      into(held, 4, flow, press); [flow, held] = [held, flow];
      into(held, 5, flow, carried); [carried, held] = [held, carried];
      gl.enable(gl.BLEND);
      return carried.picture;
    },
  };
}
