import { program } from './loose';

/** Fills all of what is drawn into. */
export const whole = `#version 300 es
precision highp float; out vec2 at; void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(at * 2. - 1., 0., 1.); }`;
/** For a shader that draws fog or clouds: `noise`, and `cloud`, which is some of it on top of each other, as many as `fine`. */
export const cloudy = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float cloud(vec2 p, int fine) { float v = 0., a = .5, all = 0.; for (int i = 0; i < fine; i++) { v += a * noise(p); all += a; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.; a *= .5; } return v / all; }`;
const spreads = `#version 300 es
precision highp float; in vec2 at; uniform sampler2D few; uniform vec2 texel; out vec4 colour;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  // Four looks beside each other round off the few points it was worked out in. A hair of noise, or so soft a thing shows its steps.
  colour = .25 * (texture(few, at + texel * vec2(-.5, -.25)) + texture(few, at + texel * vec2(.25, -.5)) + texture(few, at + texel * vec2(.5, .25)) + texture(few, at + texel * vec2(-.25, .5)));
  colour += (hash(gl_FragCoord.xy) - .5) / 255. * step(.004, colour.a);
}`;
/** One point for so many px each way. */
const COARSE = 6;

/** Fog and clouds have no edges, so they are worked out in few points and spread over the screen. */
export function coarse(gl: WebGL2RenderingContext) {
  const picture = gl.createTexture(), into = gl.createFramebuffer(), { program: all, at } = program(gl, whole, spreads, ['few', 'texel']);
  gl.bindTexture(gl.TEXTURE_2D, picture);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let few = 0, low = 0;
  return {
    /** From here on things are drawn into it, for a screen this large. */
    begin(width: number, height: number) {
      const wide = Math.ceil(width / COARSE), high = Math.ceil(height / COARSE);
      if (few !== wide || low !== high) { few = wide; low = high; gl.bindTexture(gl.TEXTURE_2D, picture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, few, low, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.viewport(0, 0, few, low); gl.clear(gl.COLOR_BUFFER_BIT);
    },
    /** Back to the canvas. */
    end(wide: number, high: number) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, wide, high); },
    /** Spreads it over the canvas and what is there already. */
    spread() { gl.useProgram(all); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, picture); gl.uniform2f(at.texel!, 1 / few, 1 / low); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
  };
}
