/**
 * Small WebGL2 helpers shared by the render passes. Every offscreen texture in the renderer is
 * stored "y down": row 0 is the top of what it holds, so CSS coordinates map to texel rows
 * without flipping. Only the default framebuffer (the canvas the placeholders copy from) is
 * bottom-up, and the glass pass accounts for that in its fragment-to-local mapping.
 */
import { dropTexture, emptyCard, holdTexture } from "../scene/cards";

export type GL = WebGL2RenderingContext;

/**
 * All passes share the worker's context. A state change is a message to WebKit's GPU
 * process, even if the previous pass left exactly the state the next one needs.
 * Keep these bindings here, including when allocating targets or uploading images.
 * Deleted objects cannot be requested again. Forget everything on pool reset and
 * context restoration (which can return the very same JS context).
 */
const states = new WeakMap<GL, DrawState>();

export function drawState(gl: GL): DrawState {
  let state = states.get(gl);
  if (!state) {
    state = new DrawState(gl);
    states.set(gl, state);
  }
  return state;
}

export function forgetState(gl: GL): void {
  states.delete(gl);
  emptyCard(gl);
}

class DrawState {
  private program?: WebGLProgram;
  private draw?: WebGLFramebuffer | null;
  private read?: WebGLFramebuffer | null;
  private unit = -1;
  private textures: WebGLTexture[] = [];
  private blending?: boolean;
  private blendSet = false;
  private clipping?: boolean;
  private view = [-1, -1, -1, -1];
  private clip = [-1, -1, -1, -1];
  private color = [-1, -1, -1, -1];

  constructor(private readonly gl: GL) {}

  // Locations are unique to a link. A different program can't overwrite these
  // values. Optimized-out uniforms have no location and need no GL call.
  private values = new WeakMap<WebGLUniformLocation, number[]>();

  private changed(location: WebGLUniformLocation | null, x: number, y = 0, z = 0, w = 0): boolean {
    if (!location) return false;
    const held = this.values.get(location);
    if (held) return update(held, x, y, z, w);
    this.values.set(location, [x, y, z, w]);
    return true;
  }

  uniform1i(location: WebGLUniformLocation | null, x: number): void {
    if (this.changed(location, x)) this.gl.uniform1i(location, x);
  }

  uniform1f(location: WebGLUniformLocation | null, x: number): void {
    if (this.changed(location, x)) this.gl.uniform1f(location, x);
  }

  uniform2f(location: WebGLUniformLocation | null, x: number, y: number): void {
    if (this.changed(location, x, y)) this.gl.uniform2f(location, x, y);
  }

  uniform3f(location: WebGLUniformLocation | null, x: number, y: number, z: number): void {
    if (this.changed(location, x, y, z)) this.gl.uniform3f(location, x, y, z);
  }

  uniform4f(
    location: WebGLUniformLocation | null,
    x: number,
    y: number,
    z: number,
    w: number,
  ): void {
    if (this.changed(location, x, y, z, w)) this.gl.uniform4f(location, x, y, z, w);
  }

  use(program: WebGLProgram): void {
    if (this.program === program) return;
    this.gl.useProgram(program);
    this.program = program;
  }

  framebuffer(target: WebGLFramebuffer | null): void {
    if (this.draw === target) return;
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, target);
    this.draw = this.read = target;
  }

  /** Blits can leave a separate read binding. Select it explicitly before any readback. */
  readFrom(source: WebGLFramebuffer): void {
    if (this.read === source) return;
    this.gl.bindFramebuffer(this.gl.READ_FRAMEBUFFER, source);
    this.read = source;
  }

  /** Uploads also need the right unit active when its texture was already bound. */
  texture(unit: number, texture: WebGLTexture, upload = false): void {
    const gl = this.gl;
    const bound = this.textures[unit] === texture;
    if (bound && !upload) return;
    if (this.unit !== unit) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      this.unit = unit;
    }
    if (bound) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    this.textures[unit] = texture;
  }

  blend(on: boolean): void {
    if (this.blending === on) return;
    const gl = this.gl;
    if (on) {
      gl.enable(gl.BLEND);
      if (!this.blendSet) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.blendSet = true;
    } else gl.disable(gl.BLEND);
    this.blending = on;
  }

  viewport(x: number, y: number, width: number, height: number): void {
    if (update(this.view, x, y, width, height)) this.gl.viewport(x, y, width, height);
  }

  scissor(x: number, y: number, width: number, height: number): void {
    if (!this.clipping) this.gl.enable(this.gl.SCISSOR_TEST);
    this.clipping = true;
    if (update(this.clip, x, y, width, height)) this.gl.scissor(x, y, width, height);
  }

  unclip(): void {
    if (this.clipping !== false) this.gl.disable(this.gl.SCISSOR_TEST);
    this.clipping = false;
  }

  clear(r: number, g: number, b: number, a: number): void {
    if (update(this.color, r, g, b, a)) this.gl.clearColor(r, g, b, a);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }
}

function update(values: number[], x: number, y: number, z: number, w: number): boolean {
  if (
    Object.is(values[0], x) &&
    Object.is(values[1], y) &&
    Object.is(values[2], z) &&
    Object.is(values[3], w)
  )
    return false;
  values[0] = x;
  values[1] = y;
  values[2] = z;
  values[3] = w;
  return true;
}

export interface PendingProgram {
  readonly name: string;
  readonly program: WebGLProgram;
  readonly vs: WebGLShader;
  readonly fs: WebGLShader;
}

/** Start compiling and linking a program without blocking on LINK_STATUS. */
export function beginProgram(
  gl: GL,
  name: string,
  vertex: string,
  fragment: string,
): PendingProgram {
  const program = gl.createProgram();
  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    gl.deleteProgram(program);
    throw new Error(`Could not create the ${name} shader`);
  }
  gl.shaderSource(vs, vertex);
  gl.compileShader(vs);
  gl.shaderSource(fs, fragment);
  gl.compileShader(fs);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  return { name, program, vs, fs };
}

/** Validate a program started with `beginProgram` and release its shader objects. */
export function finishProgram(gl: GL, pending: PendingProgram): WebGLProgram {
  const { name, program, vs, fs } = pending;
  // Check link status once rather than stalling on each shader's COMPILE_STATUS first.
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const vsFailed = !gl.getShaderParameter(vs, gl.COMPILE_STATUS);
    const fsFailed = !gl.getShaderParameter(fs, gl.COMPILE_STATUS);
    const vsLog = vsFailed ? (gl.getShaderInfoLog(vs) ?? "") : "";
    const fsLog = fsFailed ? (gl.getShaderInfoLog(fs) ?? "") : "";
    const linkLog = gl.getProgramInfoLog(program) ?? "";
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.deleteProgram(program);
    if (vsFailed) throw new Error(`The ${name} vertex shader did not compile: ${vsLog}`);
    if (fsFailed) throw new Error(`The ${name} fragment shader did not compile: ${fsLog}`);
    throw new Error(`The ${name} shader did not link: ${linkLog}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return program;
}

/** `KHR_parallel_shader_compile`'s query, in case the extension object leaves it out. */
const COMPLETION_STATUS_KHR = 0x91b1;

/**
 * The query that tells whether a link has finished without waiting for it, or null where the
 * driver links synchronously (`KHR_parallel_shader_compile` is missing) and a link can't be
 * watched: there, the first status check after `linkProgram` waits for it.
 */
export function completionQuery(gl: GL): number | null {
  const extension = gl.getExtension("KHR_parallel_shader_compile") as {
    COMPLETION_STATUS_KHR?: number;
  } | null;
  if (!extension) return null;
  return extension.COMPLETION_STATUS_KHR ?? COMPLETION_STATUS_KHR;
}

/**
 * Whether `finishProgram` would return at once: the link is done (or failed), or can't be watched
 * (`query` null), or the context is gone (and every status reads null).
 */
export function linkDone(gl: GL, pending: PendingProgram, query: number | null): boolean {
  if (query === null) return true;
  return gl.getProgramParameter(pending.program, query) !== false;
}

/** Release a pending program that will never be finished (disposed before first use). */
export function abortProgram(gl: GL, pending: PendingProgram | null | undefined): void {
  if (!pending) return;
  gl.deleteShader(pending.vs);
  gl.deleteShader(pending.fs);
  gl.deleteProgram(pending.program);
}

export function compileProgram(
  gl: GL,
  name: string,
  vertex: string,
  fragment: string,
): WebGLProgram {
  return finishProgram(gl, beginProgram(gl, name, vertex, fragment));
}

/** Uniform locations by name, looked up once per program. */
export function uniforms<const Names extends readonly string[]>(
  gl: GL,
  program: WebGLProgram,
  names: Names,
): Record<Names[number], WebGLUniformLocation | null> {
  const out = {} as Record<Names[number], WebGLUniformLocation | null>;
  for (const name of names) out[name as Names[number]] = gl.getUniformLocation(program, name);
  return out;
}

export interface Target {
  readonly texture: WebGLTexture;
  readonly framebuffer: WebGLFramebuffer;
  readonly width: number;
  readonly height: number;
}

/**
 * An RGBA8 texture with a framebuffer, linear filtering and clamped edges, cleared. A context owes
 * a page empty textures, and ANGLE makes one whose first use covers only a part of it so on the
 * CPU: 10 ms on an iPhone for one the size of the screen. Clearing all of it first costs nothing.
 * Leaves the scissor test disabled, the canvas bound and the new texture on unit zero.
 */
export function createTarget(gl: GL, width: number, height: number): Target {
  const texture = gl.createTexture();
  const state = drawState(gl);
  state.texture(0, texture, true);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
  holdTexture(gl, texture, width, height);
  setSampling(gl, gl.LINEAR);
  const framebuffer = gl.createFramebuffer();
  state.framebuffer(framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  state.unclip();
  state.clear(0, 0, 0, 0);
  state.framebuffer(null);
  return { texture, framebuffer, width, height };
}

export function deleteTarget(gl: GL, target: Target | null | undefined): void {
  if (!target) return;
  gl.deleteTexture(target.texture);
  dropTexture(gl, target.texture);
  gl.deleteFramebuffer(target.framebuffer);
}

export function setSampling(gl: GL, filter: number): void {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/**
 * A float texture used as a table the shaders read with texelFetch: scroll offsets, clips and
 * surface transforms. Grown by reallocation, so callers re-upload after `ensure` reports growth.
 */
export class DataTexture {
  texture: WebGLTexture;
  width: number;
  height = 0;

  constructor(
    private readonly gl: GL,
    width: number,
    private readonly unit: number,
  ) {
    this.width = width;
    this.texture = gl.createTexture();
  }

  /** Upload `data` (RGBA float texels, row-major at `width` texels per row). */
  upload(data: Float32Array, texels: number): void {
    const gl = this.gl;
    const rows = Math.max(1, Math.ceil(texels / this.width));
    drawState(gl).texture(this.unit, this.texture, true);
    if (rows > this.height) {
      // Grow in powers of two so a list that keeps growing reallocates rarely.
      let height = Math.max(1, this.height);
      while (height < rows) height *= 2;
      this.height = height;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, this.width, height, 0, gl.RGBA, gl.FLOAT, null);
      setSampling(gl, gl.NEAREST);
    }
    // These flags would otherwise rescale the table by its fourth component.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (rows === 1) {
      // Single-row tables (scroll offsets, small clip/owner tables) upload only their live texels.
      const width = Math.min(this.width, Math.max(1, texels));
      const needed = width * 4;
      const upload = data.length >= needed ? data : pad(data, needed);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, 1, gl.RGBA, gl.FLOAT, upload, 0);
    } else {
      const needed = rows * this.width * 4;
      const padded = data.length >= needed ? data : pad(data, needed);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.width, rows, gl.RGBA, gl.FLOAT, padded, 0);
    }
  }

  dispose(): void {
    this.gl.deleteTexture(this.texture);
  }
}

/** Uploads are synchronous, so one zero-padded copy serves every table. */
let padding = new Float32Array(0);

function pad(data: Float32Array, length: number): Float32Array {
  if (padding.length < length) padding = new Float32Array(length);
  padding.set(data);
  padding.fill(0, data.length, length);
  return padding;
}
