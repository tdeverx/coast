import { drew, vouchFor } from '../../coastal/materials/liquid-glass/vendor/capture/media';
import type { Part } from '../../coastal/elements/crop';
import { head, shaders } from './shaders';

type Source = TexImageSource & { width?: number };
export type Shot = { texture: WebGLTexture; wide: number; high: number; part?: Part };
export type Sign = { texture: WebGLTexture; /** A point that is letter all round, in shares of it, and how far in it is, in shares of its width. */ x: number; y: number; deep: number };
export type Scene = { shader: string; p: number; d: number; from: Shot; to: Shot; behind: Shot; beyond: Shot; ground: string; corner: number; card?: readonly number[]; ages?: readonly [number, number]; sign?: Sign & { box: readonly number[] } };

const all = `#version 300 es
in vec2 at; out vec2 q; void main() { q = vec2(at.x, 1. - at.y); gl_Position = vec4(at * 2. - 1., 0., 1.); }`;

/** Draws two pictures on their way into each other, on one canvas that the glass over it reads like any other. */
export function painter(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return;
  vouchFor(canvas);
  const made = new Map<string, { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }>();
  const part = (kind: number, text: string) => { const one = gl.createShader(kind)!; gl.shaderSource(one, text); gl.compileShader(one); if (!gl.getShaderParameter(one, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(one) ?? 'shader'); return one; };
  const use = (name: string) => {
    let one = made.get(name);
    if (!one) {
      const program = gl.createProgram()!, places = new Map<string, WebGLUniformLocation | null>();
      gl.attachShader(program, part(gl.VERTEX_SHADER, all)); gl.attachShader(program, part(gl.FRAGMENT_SHADER, head + shaders[name]));
      gl.bindAttribLocation(program, 0, 'at'); gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'program');
      one = { program, at: (uniform) => { if (!places.has(uniform)) places.set(uniform, gl.getUniformLocation(program, uniform)); return places.get(uniform)!; } };
      made.set(name, one);
    }
    gl.useProgram(one.program);
    return one.at;
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const fill = (texture: WebGLTexture, source: Source) => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
  };
  const colour = (() => { const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!, known = new Map<string, number[]>(); return (css: string) => { if (!known.has(css)) { pen.fillStyle = css; pen.fillRect(0, 0, 1, 1); known.set(css, [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map((one) => one / 255)); } return known.get(css)!; }; })();

  return {
    shot(source: Source, wide: number, high: number, cut?: Part): Shot { const texture = gl.createTexture()!; fill(texture, source); return { texture, wide, high, part: cut }; },
    drop(shot: Shot) { gl.deleteTexture(shot.texture); },
    sign(source: Source): Omit<Sign, 'x' | 'y' | 'deep'> { const texture = gl.createTexture()!; fill(texture, source); return { texture }; },
    draw({ shader, p, d, from, to, behind, beyond, ground, corner, card, ages, sign }: Scene, scale: number) {
      const wide = Math.round(canvas.clientWidth * scale), high = Math.round(canvas.clientHeight * scale);
      if (!wide || !high) return;
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      gl.viewport(0, 0, wide, high);
      const at = use(shader);
      for (const [i, [name, shot]] of ([['F', from], ['T', to], ['E', behind], ['G', beyond]] as const).entries()) {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, shot.texture);
        gl.uniform1i(at(`u${name}`), i); gl.uniform2f(at(`s${name}`), shot.wide, shot.high);
        const { part: cut } = shot; gl.uniform4f(at(`c${name}`), ...(cut ? [cut.x / shot.wide, cut.y / shot.high, cut.width / shot.wide, cut.height / shot.high] as const : [0, 0, 1, 1] as const));
      }
      if (sign) {
        gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, sign.texture); gl.uniform1i(at('uN'), 4);
        const [x, y, w, h] = sign.box.map((one) => one * scale) as [number, number, number, number];
        gl.uniform4f(at('sign'), x, y, w, h); gl.uniform2f(at('pivot'), sign.x, sign.y);
        // As large as it has to get for that one letter to fill the screen.
        gl.uniform1f(at('deep'), Math.log(Math.max(8, (1.25 * Math.hypot(wide, high)) / (sign.deep * w))));
      }
      gl.uniform2f(at('px'), wide, high); gl.uniform1f(at('p'), p); gl.uniform1f(at('d'), d); gl.uniform1f(at('corner'), corner * scale);
      gl.uniform3fv(at('ground'), colour(ground)); gl.uniform4fv(at('card'), (card ?? [0, 0, 1, 1]).map((one) => one * scale)); gl.uniform2fv(at('ages'), ages ?? [0, 0]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      drew(canvas);
    },
  };
}

/** The point of a logo that is furthest from any edge of its letters, so flying into it ends inside a letter. */
export function heart(source: CanvasImageSource, wide: number, high: number) {
  const w = 220, h = Math.max(1, Math.round((w * high) / wide)), pen = new OffscreenCanvas(w, h).getContext('2d')!;
  pen.drawImage(source, 0, 0, w, h);
  const { data } = pen.getImageData(0, 0, w, h), far = new Float32Array(w * h), at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : far[y * w + x]!);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) far[y * w + x] = data[(y * w + x) * 4 + 3]! > 200 ? Math.min(at(x - 1, y), at(x, y - 1), at(x - 1, y - 1), at(x + 1, y - 1)) + 1 : 0;
  let best = 0, spot = { x: w / 2, y: h / 2 };
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; if (!far[i]) continue;
    far[i] = Math.min(far[i]!, Math.min(at(x + 1, y), at(x, y + 1), at(x + 1, y + 1), at(x - 1, y + 1)) + 1);
    if (far[i]! > best) { best = far[i]!; spot = { x: x + 0.5, y: y + 0.5 }; }
  }
  return { x: spot.x / w, y: spot.y / h, deep: Math.max(0.8, best * 0.8) / w };
}
