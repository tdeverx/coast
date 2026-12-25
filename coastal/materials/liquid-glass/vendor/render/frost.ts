import {
  beginProgram,
  createTarget,
  deleteTarget,
  finishProgram,
  drawState,
  type GL,
  type PendingProgram,
  type Target,
  uniforms,
} from "./gl";
import {
  EMPTY,
  expand,
  holding,
  intersect,
  intersects,
  isEmpty,
  joinExact,
  union,
  type Box,
  type Region,
} from "./rect";
export { PROGRESSIVE_SIGMAS, progressiveSigmas } from "./progressive";
import blurFragment from "./shaders/frost-blur.frag.glsl?raw";
import downFragment from "./shaders/frost-down.frag.glsl?raw";
import fullscreenVertex from "./shaders/fullscreen.vert.glsl?raw";

/**
 * Frost is a blurred copy of a backdrop, computed on a grid of small cells and only where
 * frosted glass reads it: average each 4 px cell (in a gamma that favours light or dark
 * detail), then a separable Gaussian of the frost's full sigma over the cells, read
 * bilinearly by the glass. The cells are a quarter of the sigma or less, so the Gaussian
 * spans several of them and no cell shows. It stays valid until its backdrop changes, so glass
 * gliding over a still page reuses it, and a margin around what was needed lets small moves
 * reuse it too.
 */

/** Extra CSS px frosted around what glass needs, so small moves don't recompute. */
const MARGIN = 64;
/** Largest cell, CSS px; the downsample reads up to 8 × 8 bilinear taps per cell. */
const MAX_CELL = 4;
/** Cells per sigma, at least: the Gaussian spans 2.5 cells per sigma at the largest cell. */
const CELLS_PER_SIGMA = 2.5;
/** Most taps to either side of the separable Gaussian (the shader's loop bound). */
const MAX_TAPS = 16;

/**
 * The cell size, CSS px, for a frost of `sigma`. A frost too wide for the Gaussian's taps at the
 * largest cell takes larger cells, so the taps still span 2.5
 * sigma to either side.
 */
export function frostCell(sigma: number): number {
  const cell = Math.min(MAX_CELL, Math.max(1, sigma / CELLS_PER_SIGMA));
  return Math.max(cell, (2.5 * sigma) / MAX_TAPS);
}

export function frostTaps(sigma: number): number {
  return Math.min(MAX_TAPS, Math.ceil((2.5 * sigma) / frostCell(sigma)));
}

/**
 * Extra CSS px the backdrop must be painted past a glass read so every cell of the read can
 * blur inside `safeCells` without touching unpainted pixels, even at fractional positions.
 */
export function frostReach(sigma: number): number {
  if (sigma <= 0) return 0;
  const cell = frostCell(sigma);
  return (frostTaps(sigma) + 2) * cell + 2;
}

export interface FrostSource {
  readonly target: Target;
  /** Changes whenever the backdrop's content changes. */
  readonly signature: string;
  /** Where the backdrop is valid, CSS px. */
  readonly valid: Region;
}

export interface Frost {
  readonly texture: WebGLTexture;
  /** Multiply a screen CSS position by this to get the frost texture's uv. */
  readonly uvScale: readonly [number, number];
  /** Coast: added to that uv, for a frost that shares its texture with others. */
  readonly uvOffset?: readonly [number, number];
  readonly gamma: number;
}

interface Entry {
  readonly cell: number;
  readonly sigma: number;
  readonly taps: number;
  /** The Gaussian's weight for taps 1..MAX_TAPS, as the blur shader used to compute them. */
  readonly weights: Float32Array;
  readonly gamma: number;
  readonly width: number;
  readonly height: number;
  readonly blurred: Target;
  readonly frost: Frost;
  signature: string;
  /** Where `blurred` holds the frost of `signature`, in cells: exactly what was blurred. */
  valid: Box[];
  usedAt: number;
}

/**
 * The downsampled cells and the first blur pass: written and read within one `compute`, so every
 * entry of a size shares them.
 */
interface Scratch {
  readonly down: Target;
  readonly across: Target;
}

/** Coast: the frosts of one progressive blur (see `ensureTogether`). */
interface Shared {
  readonly width: number;
  readonly height: number;
  readonly down: Target;
  readonly across: Target;
  readonly blurred: Target;
  signature: string;
  frosts: readonly Frost[];
  usedAt: number;
}

/** More separate boxes than this in an entry's validity and it is blurred afresh. */
const MAX_VALID_BOXES = 12;
/** Keep a few recent blend values, not a full texture for every slider position. */
const MAX_RECENT_BLENDS = 3;

export class FrostCache {
  private readonly down: WebGLProgram;
  private readonly blur: WebGLProgram;
  private readonly uDown;
  private readonly uBlur;
  private readonly entries = new Map<string, Entry>();
  private readonly scratch = new Map<string, Scratch>();
  private readonly shared = new Map<number, Shared>();
  private frame = 0;
  private blurSigma = Number.NaN;

  static begin(gl: GL): { down: PendingProgram; blur: PendingProgram } {
    return {
      down: beginProgram(gl, "frost downsample", fullscreenVertex, downFragment),
      blur: beginProgram(gl, "frost blur", fullscreenVertex, blurFragment),
    };
  }

  constructor(
    private readonly gl: GL,
    pending?: { down: PendingProgram; blur: PendingProgram },
  ) {
    const started = pending ?? FrostCache.begin(gl);
    this.down = finishProgram(gl, started.down);
    this.blur = finishProgram(gl, started.blur);
    this.uDown = uniforms(gl, this.down, [
      "uSource",
      "uSourceSize",
      "uCell",
      "uTaps",
      "uGamma",
      "uOrigin",
    ] as const);
    this.uBlur = uniforms(gl, this.blur, ["uSource", "uAxis", "uTaps", "uWeights", "uBounds"] as const);
    drawState(gl).use(this.down);
    gl.uniform1i(this.uDown.uSource, 0);
    drawState(gl).use(this.blur);
    gl.uniform1i(this.uBlur.uSource, 0);
  }

  beginFrame(): void {
    this.frame += 1;
  }

  /**
   * Frost of `source` at `sigma` CSS px, valid at least over every box of `need` (screen CSS
   * px). `key` names the source texture; entries are per source, sigma and gamma.
   */
  ensure(
    key: string,
    source: FrostSource,
    sigma: number,
    gamma: number,
    need: Region,
    viewport: { width: number; height: number },
  ): Frost {
    const gl = this.gl;
    const cell = frostCell(sigma);
    const width = Math.max(1, Math.ceil(viewport.width / cell));
    const height = Math.max(1, Math.ceil(viewport.height / cell));
    const family = `${key}|${sigma}|`;
    const id = `${family}${gamma}`;
    let entry = this.entries.get(id);
    if (entry && (entry.width !== width || entry.height !== height)) {
      this.free(id, entry);
      entry = undefined;
    }
    const changed = entry !== undefined && entry.signature !== source.signature;
    if (!entry) {
      // Don't evict anything a surface has already asked to sample this frame.
      const stale = [...this.entries].filter(([entryId, candidate]) =>
        entryId.startsWith(family) && candidate.usedAt < this.frame);
      if (stale.length > MAX_RECENT_BLENDS) {
        stale.sort((a, b) => a[1].usedAt - b[1].usedAt);
        for (const [entryId, candidate] of stale.slice(0, -MAX_RECENT_BLENDS))
          this.free(entryId, candidate);
      }
      const blurred = createTarget(gl, width, height);
      const scaled = sigma / cell;
      const taps = frostTaps(sigma);
      entry = {
        cell,
        sigma: scaled,
        taps,
        weights: gaussianWeights(scaled),
        gamma,
        width,
        height,
        blurred,
        frost: {
          texture: blurred.texture,
          uvScale: [1 / (cell * width), 1 / (cell * height)],
          gamma,
        },
        signature: "",
        valid: [],
        usedAt: this.frame,
      };
      this.entries.set(id, entry);
    }
    entry.usedAt = this.frame;
    if (changed) entry.valid = [];
    entry.signature = source.signature;
    const pending: Box[] = [];
    for (const box of need) {
      if (isEmpty(box)) continue;
      const cells = toCells(box, cell, entry);
      if (isEmpty(cells)) continue;
      // Bilinear sampling can reach either neighbour of an edge cell. Keep that apron
      // even when a later frame moves within the cells computed on a scrolling frame.
      const read = intersect(expand(cells, 1), [0, 0, width, height]);
      if (!uncovered(entry.valid, read).length) continue;
      // A new signature discards all speculative work. Resume prefetching on a miss
      // against a still backdrop, when nearby cells can actually be reused.
      const wanted = changed ? read : toCells(expand(box, MARGIN), cell, entry);
      const safe = intersect(wanted, safeCells(entry, source, box, viewport));
      if (isEmpty(safe)) continue;
      let pieces = uncovered(entry.valid, safe);
      if (entry.valid.length + pieces.length > MAX_VALID_BOXES) {
        entry.valid = [];
        pieces = [safe];
      }
      for (const piece of pieces) {
        pending.push(piece);
        entry.valid = joinExact(entry.valid, piece);
      }
    }
    if (pending.length) this.compute(entry, source, pending, viewport);
    return entry.frost;
  }

  /** Drop entries no frame has used for a while (their glass went away). */
  sweep(): void {
    for (const [id, entry] of this.entries)
      if (this.frame - entry.usedAt > 120) this.free(id, entry);
    for (const [id, entry] of this.shared)
      if (this.frame - entry.usedAt > 120) this.freeShared(id, entry);
  }

  /** Release cached frost targets while keeping compiled shaders for a pooled worker. */
  reset(): void {
    for (const [id, entry] of this.entries) this.free(id, entry);
    for (const [id, entry] of this.shared) this.freeShared(id, entry);
    this.frame = 0;
  }

  dispose(): void {
    for (const [id, entry] of this.entries) this.free(id, entry);
    for (const [id, entry] of this.shared) this.freeShared(id, entry);
    this.gl.deleteProgram(this.down);
    this.gl.deleteProgram(this.blur);
  }

  /**
   * Finish each target for the entire region before switching framebuffers. The two
   * scratch textures have no readers outside this batch, and overlapping kernels
   * need exactly the same intermediate texels wherever they meet.
   */
  private compute(
    entry: Entry,
    source: FrostSource,
    cells: Region,
    viewport: { width: number; height: number },
  ): void {
    const gl = this.gl;
    const scratch = this.scratchFor(entry.width, entry.height);
    const c = entry.cell;
    const bounds: Box = [0, 0, entry.width, entry.height];
    const down = kernelRegion(cells, entry.taps, entry.taps, bounds);
    const across = kernelRegion(cells, 0, entry.taps, bounds);

    const state = drawState(gl);
    state.blend(false);
    state.viewport(0, 0, entry.width, entry.height);

    state.use(this.down);
    state.framebuffer(scratch.down.framebuffer);
    this.startAfresh();
    state.uniform2f(this.uDown.uOrigin, 0, 0);
    state.texture(0, source.target.texture);
    state.uniform2f(this.uDown.uSourceSize, source.target.width, source.target.height);
    const texelsPerCell = (c * source.target.width) / viewport.width;
    state.uniform1f(this.uDown.uCell, texelsPerCell);
    // Enough bilinear samples to touch every source texel of a cell, at most 8 × 8.
    state.uniform1i(this.uDown.uTaps, Math.min(8, Math.max(1, Math.ceil(texelsPerCell / 2))));
    state.uniform1f(this.uDown.uGamma, entry.gamma);
    drawRegion(gl, down);

    state.use(this.blur);
    state.uniform1i(this.uBlur.uTaps, entry.taps);
    gl.uniform4i(this.uBlur.uBounds, 0, 0, entry.width - 1, entry.height - 1);
    if (this.blurSigma !== entry.sigma) {
      gl.uniform1fv(this.uBlur.uWeights, entry.weights);
      this.blurSigma = entry.sigma;
    }

    state.framebuffer(scratch.across.framebuffer);
    this.startAfresh();
    state.texture(0, scratch.down.texture);
    gl.uniform2i(this.uBlur.uAxis, 1, 0);
    drawRegion(gl, across);

    state.framebuffer(entry.blurred.framebuffer);
    state.texture(0, scratch.across.texture);
    gl.uniform2i(this.uBlur.uAxis, 0, 1);
    drawRegion(gl, cells);
  }

  /**
   * Coast: what the bound target held is not needed, so the graphics card need not load it. Cleared, not invalidated:
   * Safari takes an invalidated target for one never drawn on and fills it anew on the CPU, which held the page for half of every picture.
   */
  private startAfresh(): void {
    const state = drawState(this.gl);
    state.unclip();
    state.clear(0, 0, 0, 0);
  }

  /**
   * Coast: all the frosts of one progressive blur, side by side in one texture. Every switch of
   * target costs the graphics card a pass over the whole of it, however little is drawn. Made one
   * by one, five strengths took fifteen passes on textures the size of the screen; here it is
   * three, on textures as small as what shows.
   */
  ensureTogether(
    id: number,
    key: string,
    source: FrostSource,
    gamma: number,
    needs: readonly (readonly [sigma: number, box: Box])[],
    viewport: { width: number; height: number },
  ): readonly Frost[] {
    const signature = `${key}|${source.signature}|${gamma}|${viewport.width}x${viewport.height}|${needs.join("|")}`;
    let entry = this.shared.get(id);
    if (entry?.signature === signature) {
      entry.usedAt = this.frame;
      return entry.frosts;
    }
    // Each frost's cells: what is read of it, and what its blur reads past that.
    const parts = needs.map(([sigma, box]) => {
      const cell = frostCell(sigma);
      const taps = frostTaps(sigma);
      const bounds: Box = [0, 0, Math.max(1, Math.ceil(viewport.width / cell)), Math.max(1, Math.ceil(viewport.height / cell))];
      const seen = toCells(box, cell, { width: bounds[2], height: bounds[3] });
      const empty = isEmpty(box) || isEmpty(seen);
      // One cell more all round, also past the screen's edge, for what lies between two cells.
      const cells: Box = empty ? EMPTY : expand(seen, 1);
      const held: Box = empty ? EMPTY : intersect(expand(cells, taps), bounds);
      return { cell, taps, sigma: sigma / cell, cells, held, room: union(cells, held), empty, x: 0, y: 0 };
    });
    const wide = parts.map(({ room }) => room[2] - room[0] + 1);
    const high = parts.map(({ room }) => room[3] - room[1] + 1);
    const sum = (list: readonly number[]) => list.reduce((total, value) => total + value, 0);
    const beside = sum(wide) * Math.max(...high) <= Math.max(...wide) * sum(high);
    let at = 0;
    parts.forEach((part, index) => {
      if (beside) part.x = at;
      else part.y = at;
      at += beside ? wide[index]! : high[index]!;
    });
    const width = Math.ceil((beside ? at : Math.max(...wide)) / 64) * 64;
    const height = Math.ceil((beside ? Math.max(...high) : at) / 64) * 64;
    const gl = this.gl;
    // Kept while it fits and is not far too big, so a panel sliding in does not make new ones.
    if (entry && (entry.width < width || entry.height < height || entry.width * entry.height > 4 * width * height)) {
      this.freeShared(id, entry);
      entry = undefined;
    }
    if (!entry) {
      const target = () => createTarget(gl, width, height);
      entry = { width, height, down: target(), across: target(), blurred: target(), signature: "", frosts: [], usedAt: this.frame };
      this.shared.set(id, entry);
    }
    entry.usedAt = this.frame;
    entry.signature = signature;
    const { width: w, height: h, down, across, blurred } = entry;
    const drawn = parts.filter((part) => !part.empty);
    const draw = (part: (typeof parts)[number], [left, top, right, bottom]: Box) => {
      drawState(gl).scissor(left - part.room[0] + part.x, top - part.room[1] + part.y, right - left, bottom - top);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const state = drawState(gl);
    state.blend(false);
    state.viewport(0, 0, w, h);
    state.use(this.down);
    state.framebuffer(down.framebuffer);
    this.startAfresh();
    state.texture(0, source.target.texture);
    state.uniform2f(this.uDown.uSourceSize, source.target.width, source.target.height);
    state.uniform1f(this.uDown.uGamma, gamma);
    for (const part of drawn) {
      const texels = (part.cell * source.target.width) / viewport.width;
      state.uniform1f(this.uDown.uCell, texels);
      state.uniform1i(this.uDown.uTaps, Math.min(8, Math.max(1, Math.ceil(texels / 2))));
      state.uniform2f(this.uDown.uOrigin, part.x - part.room[0], part.y - part.room[1]);
      draw(part, part.held);
    }
    state.use(this.blur);
    const blur = (from: Target, to: Target, vertical: boolean) => {
      state.framebuffer(to.framebuffer);
      this.startAfresh();
      state.texture(0, from.texture);
      gl.uniform2i(this.uBlur.uAxis, vertical ? 0 : 1, vertical ? 1 : 0);
      for (const part of drawn) {
        const { cells, held, room, x, y } = part;
        state.uniform1i(this.uBlur.uTaps, part.taps);
        if (this.blurSigma !== part.sigma) {
          gl.uniform1fv(this.uBlur.uWeights, gaussianWeights(part.sigma));
          this.blurSigma = part.sigma;
        }
        const dx = x - room[0];
        const dy = y - room[1];
        gl.uniform4i(this.uBlur.uBounds, held[0] + dx, held[1] + dy, held[2] + dx - 1, held[3] + dy - 1);
        draw(part, vertical ? cells : [Math.max(cells[0], held[0]), held[1], Math.min(cells[2], held[2]), held[3]]);
      }
    };
    blur(down, across, false);
    blur(across, blurred, true);
    entry.frosts = parts.map(({ cell, room, x, y }) => ({
      texture: blurred.texture,
      uvScale: [1 / (cell * w), 1 / (cell * h)] as const,
      uvOffset: [(x - room[0]) / w, (y - room[1]) / h] as const,
      gamma,
    }));
    return entry.frosts;
  }

  private freeShared(id: number, entry: Shared): void {
    for (const target of [entry.down, entry.across, entry.blurred]) deleteTarget(this.gl, target);
    this.shared.delete(id);
  }

  private scratchFor(width: number, height: number): Scratch {
    const id = `${width}x${height}`;
    let scratch = this.scratch.get(id);
    if (!scratch) {
      scratch = {
        down: createTarget(this.gl, width, height),
        across: createTarget(this.gl, width, height),
      };
      this.scratch.set(id, scratch);
    }
    return scratch;
  }

  private free(id: string, entry: Entry): void {
    deleteTarget(this.gl, entry.blurred);
    this.entries.delete(id);
    for (const other of this.entries.values())
      if (other.width === entry.width && other.height === entry.height) return;
    const size = `${entry.width}x${entry.height}`;
    const scratch = this.scratch.get(size);
    if (!scratch) return;
    deleteTarget(this.gl, scratch.down);
    deleteTarget(this.gl, scratch.across);
    this.scratch.delete(size);
  }
}

/**
 * The blur's weights for taps 1..MAX_TAPS: exp(-0.5 tap² / sigma²), each step rounded to float
 * as the shader computed them per pixel before.
 */
export function gaussianWeights(sigma: number): Float32Array {
  const weights = new Float32Array(MAX_TAPS);
  const s = Math.fround(Math.max(sigma, 0.01));
  const variance = Math.fround(s * s);
  for (let tap = 1; tap <= MAX_TAPS; tap += 1) {
    const exponent = Math.fround(Math.fround(-0.5 * tap * tap) / variance);
    weights[tap - 1] = Math.exp(exponent);
  }
  return weights;
}

/**
 * The cells whose blur reads only backdrop the source holds around `need`: `compute` downsamples
 * `taps` cells past each blurred one, so they stay that far inside the held box. A side on the
 * viewport's edge is exempt, as the texture clamps there.
 */
function safeCells(
  entry: Entry,
  source: FrostSource,
  need: Box,
  viewport: { width: number; height: number },
): Box {
  const c = entry.cell;
  const t = entry.taps;
  const cells = toCells(need, c, entry);
  // Look up the painted box that holds the full blur kernel around `need`, not just `need`
  // itself, so an older narrower paint can't clip an edge band out of `need`.
  const required = intersect(
    [(cells[0] - t) * c, (cells[1] - t) * c, (cells[2] + t) * c, (cells[3] + t) * c],
    [0, 0, viewport.width, viewport.height],
  );
  const held = holding(source.valid, required);
  if (isEmpty(held)) return [0, 0, 0, 0];
  return [
    held[0] > 0 ? Math.ceil(held[0] / c) + t : 0,
    held[1] > 0 ? Math.ceil(held[1] / c) + t : 0,
    held[2] < viewport.width ? Math.floor(held[2] / c) - t : entry.width,
    held[3] < viewport.height ? Math.floor(held[3] / c) - t : entry.height,
  ];
}

/** The cells of the entry a CSS box touches. */
function toCells(box: Box, cell: number, entry: { width: number; height: number }): Box {
  return intersect(
    [
      Math.floor(box[0] / cell),
      Math.floor(box[1] / cell),
      Math.ceil(box[2] / cell),
      Math.ceil(box[3] / cell),
    ],
    [0, 0, entry.width, entry.height],
  );
}

/** The parts of `box` no box of `region` holds, as disjoint boxes. */
export function uncovered(region: readonly Box[], box: Box): Box[] {
  let rest: Box[] = [box];
  for (const held of region) {
    if (!rest.length) break;
    const next: Box[] = [];
    for (const piece of rest) subtract(piece, held, next);
    rest = next;
  }
  return rest;
}

/** `box` less `cut`, pushed onto `out` as up to four boxes: above, below, left, right. */
function subtract(box: Box, cut: Box, out: Box[]): void {
  if (!intersects(box, cut)) {
    out.push(box);
    return;
  }
  const [x0, y0, x1, y1] = box;
  const top = Math.max(y0, cut[1]);
  const bottom = Math.min(y1, cut[3]);
  if (cut[1] > y0) out.push([x0, y0, x1, cut[1]]);
  if (cut[3] < y1) out.push([x0, cut[3], x1, y1]);
  if (cut[0] > x0) out.push([x0, top, cut[0], bottom]);
  if (cut[2] < x1) out.push([cut[2], top, x1, bottom]);
}

/** Include every tap this pass feeds, sharing the overlap of neighbouring strips. */
function kernelRegion(cells: Region, x: number, y: number, bounds: Box): Region {
  let region: Box[] = [];
  for (const [left, top, right, bottom] of cells) {
    const box = intersect([left - x, top - y, right + x, bottom + y], bounds);
    // Bound the cost of subtracting strips on very fragmented pages. Computing a
    // scratch texel twice is harmless, since all the inputs are identical.
    if (!region.length || region.length >= MAX_VALID_BOXES) region.push(box);
    else for (const piece of uncovered(region, box)) region = joinExact(region, piece);
  }
  return region;
}

function drawRegion(gl: GL, region: Region): void {
  for (const [left, top, right, bottom] of region) {
    drawState(gl).scissor(left, top, right - left, bottom - top);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
