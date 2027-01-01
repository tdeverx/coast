import { drew, vouchFor } from '../../coastal/materials/liquid-glass/vendor/capture/media';
import type { Part } from '../../coastal/elements/crop';
import { head, shaders } from './shaders';

type Source = TexImageSource & { width?: number };
export type Shot = { texture: WebGLTexture; wide: number; high: number; part?: Part };
export type Sign = { texture: WebGLTexture; /** How far each spot is inside of a letter, or outside where it is less than 0, in shares of its width. */ depth: WebGLTexture; /** The spot it flies into: the thickest one near its middle, in shares of it, and how far in that is, in shares of its width. */ x: number; y: number; deep: number };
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
    sign(source: Source & CanvasImageSource, w: number, h: number): Sign {
      const texture = gl.createTexture()!, depth = gl.createTexture()!, { wide, high, far, x, y, deep } = lettering(source, w, h);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); fill(texture, source); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.bindTexture(gl.TEXTURE_2D, depth); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, wide, high, 0, gl.RED, gl.FLOAT, far);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
      return { texture, depth, x, y, deep };
    },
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
        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, sign.depth); gl.uniform1i(at('uW'), 5);
        const [x, y, w, h] = sign.box.map((one) => one * scale) as [number, number, number, number];
        gl.uniform4f(at('sign'), x, y, w, h); gl.uniform2f(at('pivot'), sign.x, sign.y);
        // As large as it has to get for that one letter to be half the screen. The swelling does the rest.
        gl.uniform1f(at('deep'), Math.log(Math.min(90, Math.max(6, (0.5 * Math.hypot(wide, high)) / (sign.deep * w)))));
      }
      gl.uniform2f(at('px'), wide, high); gl.uniform1f(at('p'), p); gl.uniform1f(at('d'), d); gl.uniform1f(at('corner'), corner * scale);
      gl.uniform3fv(at('ground'), colour(ground)); gl.uniform4fv(at('card'), (card ?? [0, 0, 1, 1]).map((one) => one * scale)); gl.uniform2fv(at('ages'), ages ?? [0, 0]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      drew(canvas);
    },
  };
}

/** How far it is from every spot to the nearest one that is marked, squared, in one line (Felzenszwalb and Huttenlocher). */
function near(line: Float64Array, n: number, out: Float64Array) {
  const at = new Int32Array(n), edge = new Float64Array(n + 1); let k = 0; edge[0] = -1e20; edge[1] = 1e20;
  for (let i = 1; i < n; i++) {
    let s: number;
    do { const j = at[k]!; s = (line[i]! + i * i - line[j]! - j * j) / (2 * i - 2 * j); } while (s <= edge[k]! && --k > -1);
    k++; at[k] = i; edge[k] = s; edge[k + 1] = 1e20;
  }
  k = 0; for (let i = 0; i < n; i++) { while (edge[k + 1]! < i) k++; out[i] = (i - at[k]!) ** 2 + line[at[k]!]!; }
}
function distances(marked: (i: number) => boolean, w: number, h: number) {
  const all = new Float64Array(w * h), long = Math.max(w, h), line = new Float64Array(long), out = new Float64Array(long);
  for (let i = 0; i < w * h; i++) all[i] = marked(i) ? 0 : 1e12;
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) line[y] = all[y * w + x]!; near(line, h, out); for (let y = 0; y < h; y++) all[y * w + x] = out[y]!; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) line[x] = all[y * w + x]!; near(line, w, out); for (let x = 0; x < w; x++) all[y * w + x] = Math.sqrt(out[x]!); }
  return all;
}
/** The letters of a logo as distances, which stay sharp at any size, and the spot to fly into. */
export function lettering(source: CanvasImageSource, w: number, h: number) {
  // by hand: fine enough for thin letters, and read in a moment
  const wide = 720, high = Math.max(2, Math.round((wide * h) / w)), pen = new OffscreenCanvas(wide, high).getContext('2d')!;
  pen.imageSmoothingQuality = 'high'; pen.drawImage(source, 0, 0, wide, high);
  const { data } = pen.getImageData(0, 0, wide, high), solid = (i: number) => data[i * 4 + 3]!;
  // A letter ends sharply and a glow doesn't, so the line is drawn where the edges are sharpest. That holds for see-through logos too.
  // by hand: in the middle of all that are about as sharp, or the shine on a see-through letter counts and the letter doesn't
  const sharp: number[] = [], lines = Array.from({ length: 16 }, (_, i) => 40 + 10 * i);
  for (const at of lines) {
    let sum = 0, n = 0;
    for (let i = 0; i < wide * (high - 1); i++) for (const next of [i + 1, i + wide]) if (solid(i) > at !== solid(next) > at) { sum += Math.abs(solid(i) - solid(next)); n++; }
    sharp.push(n ? sum / n : 0);
  }
  const good = 0.93 * Math.max(...sharp); let run = 0, longest = 0, end = 0;
  sharp.forEach((one, i) => { run = one >= good ? run + 1 : 0; if (run > longest) { longest = run; end = i; } });
  const line = lines[Math.round(end - (longest - 1) / 2)] ?? 128;
  const letter = (i: number) => solid(i) > line, out = distances(letter, wide, high), into = distances((i) => !letter(i), wide, high), far = new Float32Array(wide * high);
  let best = -1e9, spot = 0;
  for (let i = 0; i < wide * high; i++) {
    // Between two spots the edge is in the middle, and how solid they are says where.
    far[i] = (into[i]! - out[i]! + (letter(i) ? -0.5 : 0.5)) / wide;
    const x = (i % wide) / wide - 0.5, y = Math.floor(i / wide) / high - 0.5, good = Math.min(into[i]!, wide / 40) - 4 * Math.hypot(x, y * 0.6);
    if (letter(i) && good > best) { best = good; spot = i; }
  }
  // Rounded off a little, twice each way, or the grid it was measured on shows as steps once a letter is the whole screen.
  for (const step of [1, wide, 1, wide]) { const was = far.slice(); for (let i = 2 * step; i < far.length - 2 * step; i++) far[i] = (was[i - 2 * step]! + 4 * was[i - step]! + 6 * was[i]! + 4 * was[i + step]! + was[i + 2 * step]!) / 16; }
  return { wide, high, far, x: ((spot % wide) + 0.5) / wide, y: (Math.floor(spot / wide) + 0.5) / high, deep: Math.max(1, into[spot]!) / wide };
}
