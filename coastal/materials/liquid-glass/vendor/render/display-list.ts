import type { Atlas, Placement } from "./atlas";
import { cornerReach } from "../capture/css";
import { around, sameTurn } from "../core/turn";
import { MASK_CLIP_TAG, sameClipMask, sameClipPolygon, type Clip, type DisplayListPatch, type Item, type Rect, type Rgba, type Scroller, type SurfacePlace } from "../protocol";
import { type Box, EMPTY, expand, fromRect, intersect, isEmpty, union } from "./rect";

/** How many page changes are remembered by place; older ones count as touching everything. */
/** Coast: how far past its box the painter may touch pixels, CSS px. */
const EDGE = 2;
const DAMAGE_LIMIT = 256;

/**
 * The worker's copy of the page's display list, and the instance data the item painter draws
 * from it. Everything here is CPU-side and survives a lost context; the painter re-uploads it.
 *
 * Items are grouped by owner (0 for the page, else a surface id) because each group is painted
 * into a different place: page items into the backdrop, a surface's items over its glass.
 */

/** Floats per instance: eight vec4 attributes (see items.vert.glsl). */
export const INSTANCE_FLOATS = 32;

export const KIND_BOX = 0;
export const KIND_BITMAP = 1;
export const KIND_SHADOW = 2;
export const KIND_OVERLAY = 3;

/** One sampler per page in items.frag. The bitmap chooses one without changing paint order. */
export const PAGES_PER_DRAW = 4;

/** Consecutive instances drawn with the same atlas pages bound, starting at page (-1: none needed). */
export interface Run {
  readonly overlay?: true;
  readonly start: number;
  readonly count: number;
  readonly page: number;
}

export interface Group {
  readonly owner: number;
  readonly runs: readonly Run[];
  readonly count: number;
}

/**
 * Where a surface was when its items were captured: the screen origin and the CSS-transform
 * scale of the surface, from the first frame after the items arrived. Owned items move with
 * their surface from there.
 */
type Anchor = readonly [x: number, y: number, scaleX: number, scaleY: number];

/**
 * A page change: its version, and the box it touched in capture coordinates with the index of the
 * scroller it moves with (`global`: anywhere). The index follows `scrollerIndex` as it is rebuilt.
 */
interface Damage {
  readonly version: number;
  readonly scroller: number;
  scrollerIdx: number;
  readonly global: boolean;
  /** Coast: only the next frame of a film or a canvas, in the place of the last. */
  readonly film: boolean;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/**
 * The page's items that scroll and clip alike: their scroller, the clips around them (outermost
 * last), every scroller either moves with, and where they paint, in capture coordinates.
 */
interface PageGroup {
  readonly scroller: number;
  readonly clips: readonly { readonly scroller: number; readonly rect: Box; readonly even: Box }[];
  readonly scrollers: readonly number[];
  bounds: Box;
  readonly items: { readonly key: number; readonly box: Box; readonly even: Box }[];
}

/**
 * What moves the page's picture in one place: scrollers (indexes, by rising id), and items that
 * paint one flat color all over it (their keys), which look the same however they move.
 */
export interface PageMovers {
  readonly scrollers: number[];
  readonly flat: number[];
}

interface ItemSlot {
  readonly overlay?: true;
  readonly start: number;
  readonly count: number;
  readonly owner: number;
  readonly order: number;
  readonly kind: Item["kind"];
  readonly page: number;
}

export class DisplayList {
  readonly items = new Map<number, Item>();
  private readonly clips = new Map<number, Clip>();
  private readonly scrollers = new Map<number, Scroller>();
  backdrop: Rgba = [0, 0, 0, 0];
  /** Bumps whenever the clip table may have changed. */
  clipVersion = 0;

  /** Bumps when anything the page layer shows changes (page items, clips, scrollers, backdrop). */
  pageVersion = 0;
  /**
   * Where the page changed, newest last. Glass that reads none of these boxes looks the same and
   * is not redrawn.
   */
  private damage: Damage[] = [];
  /** Every page version up to this one may have touched anything. */
  private damageFloor = 0;
  /** Coast: the same without the frames of films. */
  private stillFloor = 0;
  private readonly ownerVersions = new Map<number, number>();
  private readonly anchors = new Map<number, Anchor>();
  private readonly waitingAnchor = new Set<number>();
  /** What each surface's items cover (see `ownerSpan`); null after any of them changed. */
  private spans: Map<number, Box | null> | null = null;
  /** Which owners draw each bitmap, so a new frame of a bitmap invalidates only them. */
  private bitmapOwners = new Map<number, Set<number>>();

  private instancesStale = true;
  private builtGeneration = -1;
  private instanceBacking = new Float32Array(0);
  private instanceData = new Float32Array(0);
  private groups = new Map<number, Group>();
  /** Per item key: its slice in `instanceData`, enabling in-place bufferSubData updates. */
  private itemSlots = new Map<number, ItemSlot>();
  private dirtyStart = Number.POSITIVE_INFINITY;
  private dirtyEnd = 0;
  /** Dense slot per owning surface (0 is the page), the row of its transform in the owner table. */
  private slots = new Map<number, number>();

  private clipIndex = new Map<number, number>();
  private clipTable = new Float32Array(0);
  private clipsStale = true;

  private scrollerIndex = new Map<number, number>();
  private scrollerIds: number[] = [];
  private scrollerParent: number[] = [];
  private scrollerDepth: number[] = [];
  private scrollersStale = true;
  /** Scratch for `scrollOffsets`, and the offsets it returns. */
  private ownOffsets = new Float32Array(0);
  private resolved = new Uint8Array(0);
  private offsets = new Float32Array(0);
  /** Per owner: the shallowest scroller its items use, whose movement the surface itself shows. */
  private baseScroller = new Map<number, number>();
  /** Per owner: the other scrollers its items and their clips move with. */
  private innerScrollers = new Map<number, readonly number[]>();
  /** The page's items by what they scroll with (see `pageScrollers`), made for `pageGroupsAt`. */
  private pageGroups: PageGroup[] = [];
  private pageGroupsAt = -1;
  private readonly movers: PageMovers = { scrollers: [], flat: [] };

  apply(patch: DisplayListPatch, atlas: Atlas): void {
    if (patch.reset) {
      for (const owner of this.ownerVersions.keys()) this.bump(owner);
      for (const item of this.items.values()) this.bump(item.owner);
      this.items.clear();
      this.clips.clear();
      this.scrollers.clear();
      this.anchors.clear();
      this.waitingAnchor.clear();
    }
    for (const key of patch.remove) {
      const item = this.items.get(key);
      if (!item) continue;
      this.bump(item.owner, item);
      this.items.delete(key);
      this.anchors.delete(key);
      this.waitingAnchor.delete(key);
    }
    let canPatchInPlace =
      !this.instancesStale &&
      !patch.reset &&
      patch.remove.length === 0 &&
      patch.clips.length === 0 &&
      patch.scrollers.length === 0 &&
      patch.releaseBitmaps.length === 0 &&
      this.builtGeneration === atlas.generation;
    for (const item of patch.upsert) {
      const previous = this.items.get(item.key);
      const grown = previous ? resizedFlat(previous, item) : null;
      if (grown) for (const strip of grown) this.bump(item.owner, item, strip);
      else {
        if (previous) this.bump(previous.owner, previous);
        this.bump(item.owner, item);
      }
      this.items.set(item.key, item);
      // Coast: one that only changed its place in the order still belongs to where its surface was then.
      const anchored = item.reordered && this.anchors.has(item.key);
      if (!anchored) this.anchors.delete(item.key);
      if (item.owner !== 0) {
        if (!anchored) this.waitingAnchor.add(item.key);
        canPatchInPlace = false;
      } else if (canPatchInPlace && !this.scrollerIndex.has(item.scroller)) {
        canPatchInPlace = false;
      }
    }
    if (patch.clips.length || patch.scrollers.length || patch.reset) {
      const changed = new Set<number>();
      for (const clip of patch.clips) {
        const before = this.clips.get(clip.id);
        if (!before || !sameClip(before, clip)) changed.add(clip.id);
        this.clips.set(clip.id, clip);
      }
      for (const scroller of patch.scrollers) this.scrollers.set(scroller.id, scroller);
      this.clipsStale = true;
      this.scrollersStale = true;
      this.clipVersion += 1;
      // A new scroller tree can move any layer's edges; a changed clip only what it clips (a
      // menu clipped while it morphs must not redraw every piece of glass on the page).
      if (patch.reset || patch.scrollers.length) this.bumpAll();
      else if (changed.size) this.bumpClipped(changed);
    }
    const [r, g, b, a] = patch.backdrop;
    const [pr, pg, pb, pa] = this.backdrop;
    if (r !== pr || g !== pg || b !== pb || a !== pa) {
      this.backdrop = patch.backdrop;
      this.bump(0, null);
    }
    for (const id of patch.releaseBitmaps) atlas.release(id);
    for (const upload of patch.bitmaps) {
      atlas.put(upload.id, upload.image, upload.snapshot);
      const owners = this.bitmapOwners.get(upload.id);
      if (!owners) continue;
      for (const owner of owners) if (owner !== 0) this.bump(owner);
      // A new frame of a video or canvas source: only where the page draws it changed.
      if (owners.has(0))
        for (const item of this.items.values())
          if (item.owner === 0 && item.kind === "bitmap" && item.bitmap === upload.id)
            this.bump(0, item, null, true);
    }
    if (canPatchInPlace && patch.upsert.length > 0 && this.builtGeneration === atlas.generation) {
      let patchedAll = true;
      for (const item of patch.upsert) {
        if (!this.patchItemInPlace(item, atlas)) {
          patchedAll = false;
          break;
        }
      }
      if (!patchedAll) {
        this.instancesStale = true;
        this.scrollersStale = true;
      }
    } else if (
      patch.upsert.length ||
      patch.remove.length ||
      patch.reset ||
      patch.clips.length ||
      patch.scrollers.length
    ) {
      this.instancesStale = true;
      if (patch.upsert.length || patch.reset) this.scrollersStale = true;
    }
  }

  /** Clear all scene display-list state when reusing a pooled worker. */
  reset(): void {
    this.items.clear();
    this.clips.clear();
    this.scrollers.clear();
    this.backdrop = [0, 0, 0, 0];
    this.clipVersion += 1;
    this.pageVersion = 0;
    this.damage = [];
    this.damageFloor = 0;
    this.stillFloor = 0;
    this.ownerVersions.clear();
    this.anchors.clear();
    this.waitingAnchor.clear();
    this.bitmapOwners = new Map();
    this.instancesStale = true;
    this.builtGeneration = -1;
    this.instanceData = this.instanceBacking.subarray(0, 0);
    this.groups = new Map();
    this.itemSlots = new Map();
    this.dirtyStart = Number.POSITIVE_INFINITY;
    this.dirtyEnd = 0;
    this.slots = new Map();
    this.clipIndex = new Map();
    this.clipTable = new Float32Array(0);
    this.clipsStale = true;
    this.scrollerIndex = new Map();
    this.scrollerIds = [];
    this.scrollerParent = [];
    this.scrollerDepth = [];
    this.scrollersStale = true;
    this.baseScroller = new Map();
    this.innerScrollers = new Map();
    this.pageGroups = [];
    this.pageGroupsAt = -1;
  }

  private patchItemInPlace(item: Item, atlas: Atlas): boolean {
    const slot = this.itemSlots.get(item.key);
    if (!slot || slot.owner !== item.owner || slot.order !== item.order || slot.kind !== item.kind)
      return false;
    const data = this.instanceData;
    if (item.kind === "bitmap") {
      const place = atlas.get(item.bitmap);
      if (!place || place.page !== slot.page || slot.count !== 1) return false;
      let owners = this.bitmapOwners.get(item.bitmap);
      if (!owners) this.bitmapOwners.set(item.bitmap, (owners = new Set()));
      owners.add(item.owner);
      this.writeBitmap(data, slot.start, item, place);
    } else {
      if (slot.overlay !== item.overlay) return false;
      let count = 0;
      for (let s = item.shadows.length - 1; s >= 0; s -= 1) {
        const shadow = item.shadows[s];
        if (shadow && shadow.color[3] > 0) count += 1;
      }
      const bordered = item.border.some((width) => width > 0) && item.borderColor[3] > 0;
      const drawBox = item.fill[3] > 0 || bordered;
      if (drawBox) count += 1;
      if (count !== slot.count) return false;
      let cursor = slot.start;
      for (let s = item.shadows.length - 1; s >= 0; s -= 1) {
        const shadow = item.shadows[s];
        if (!shadow || shadow.color[3] <= 0) continue;
        this.writeShadow(data, cursor, item, s);
        cursor += 1;
      }
      if (drawBox) this.writeBox(data, cursor, item);
    }
    if (slot.start < this.dirtyStart) this.dirtyStart = slot.start;
    if (slot.start + slot.count > this.dirtyEnd) this.dirtyEnd = slot.start + slot.count;
    return true;
  }

  /** After a lost context: the next `instances` call rebuilds everything for new GPU buffers. */
  invalidate(): void {
    this.instancesStale = true;
  }

  ownerVersion(owner: number): number {
    return owner === 0 ? this.pageVersion : (this.ownerVersions.get(owner) ?? 0);
  }

  /**
   * Give items that arrived since the last frame the anchor of their surface in this frame.
   * `offsets` are this frame's scroll offsets (see `scrollOffsets`). Owned items are compared in
   * capture coordinates less their base scroller's offset, so the anchor is taken in that space
   * too: where the surface is on screen, less how far its base scroller has moved by now.
   */
  assignAnchors(surfaces: readonly SurfacePlace[], offsets: Float32Array): void {
    if (!this.waitingAnchor.size) return;
    const bySurface = new Map<number, SurfacePlace>();
    for (const surface of surfaces) bySurface.set(surface.id, surface);
    for (const key of this.waitingAnchor) {
      const item = this.items.get(key);
      if (!item) {
        this.waitingAnchor.delete(key);
        continue;
      }
      const surface = bySurface.get(item.owner);
      if (!surface) continue;
      const base = this.ownerBaseScroller(item.owner);
      const bx = offsets[base * 4] ?? 0;
      const by = offsets[base * 4 + 1] ?? 0;
      this.anchors.set(key, [
        surface.screen.x - bx,
        surface.screen.y - by,
        ...surfaceScale(surface),
      ]);
      this.waitingAnchor.delete(key);
      this.instancesStale = true;
      this.bump(item.owner);
    }
  }

  /** Instance data for every owner, rebuilt or patched in place only after a change. */
  instances(atlas: Atlas): {
    data: Float32Array;
    groups: ReadonlyMap<number, Group>;
    rebuilt: boolean;
    dirtyStart: number;
    dirtyEnd: number;
  } {
    if (!this.instancesStale && this.builtGeneration === atlas.generation) {
      const dirtyStart = this.dirtyEnd > this.dirtyStart ? this.dirtyStart : 0;
      const dirtyEnd = this.dirtyEnd > this.dirtyStart ? this.dirtyEnd : 0;
      this.dirtyStart = Number.POSITIVE_INFINITY;
      this.dirtyEnd = 0;
      return { data: this.instanceData, groups: this.groups, rebuilt: false, dirtyStart, dirtyEnd };
    }
    this.ensureTables();
    this.build(atlas);
    this.instancesStale = false;
    this.builtGeneration = atlas.generation;
    this.dirtyStart = Number.POSITIVE_INFINITY;
    this.dirtyEnd = 0;
    return {
      data: this.instanceData,
      groups: this.groups,
      rebuilt: true,
      dirtyStart: 0,
      dirtyEnd: 0,
    };
  }

  /** Four texels per clip, followed by polygon vertices and alpha gradient data. */
  clipData(): Float32Array {
    this.ensureTables();
    return this.clipTable;
  }

  /**
   * `offsets` (see `scrollOffsets`) with the third number of every scroller inside `scroller`
   * (itself included) set to 1, for painting only what scrolls there; none inside `except`.
   */
  within(offsets: Float32Array, scroller: number, except = -1): Float32Array {
    this.ensureTables();
    const out = offsets.slice();
    const root = this.scrollerIndex.get(scroller);
    if (root === undefined) return out;
    const skip = this.scrollerIndex.get(except) ?? -1;
    const count = this.scrollerParent.length;
    for (let index = 0; index < count; index += 1) {
      for (let at = index, guard = 0; at >= 0 && guard < 64; guard += 1) {
        if (at === skip) break;
        if (at === root) {
          out[index * 4 + 2] = 1;
          break;
        }
        const parent = this.scrollerParent[at] ?? -1;
        if (parent === at) break;
        at = parent;
      }
    }
    return out;
  }

  /**
   * Per scroller index, the cumulative distance its content has moved on screen since capture,
   * from the frame's [id, dx, dy, ...] scroll-position deltas. Content moves opposite to the
   * scroll position, and a nested scroller carries every ancestor's movement too. The result is
   * one array rewritten by every call: copy what must outlive the next.
   */
  scrollOffsets(scroll: Float32Array, beside = 0, past = 0): Float32Array {
    this.ensureTables();
    const count = this.scrollerParent.length;
    if (this.offsets.length !== count * 4) {
      this.ownOffsets = new Float32Array(count * 2);
      this.resolved = new Uint8Array(count);
      this.offsets = new Float32Array(count * 4);
    } else {
      this.ownOffsets.fill(0);
      this.resolved.fill(0);
    }
    const own = this.ownOffsets;
    const out = this.offsets;
    const done = this.resolved;
    for (let index = 0; index + 2 < scroll.length; index += 3) {
      const at = this.scrollerIndex.get(scroll[index] ?? -1);
      if (at === undefined) continue;
      own[at * 2] = -(scroll[index + 1] ?? 0);
      own[at * 2 + 1] = -(scroll[index + 2] ?? 0);
    }
    // Coast: the picture of the page starts this far before the screen does, and everything hangs from the first scroller.
    if (count) {
      own[0] = (own[0] ?? 0) + beside;
      own[1] = (own[1] ?? 0) + past;
    }
    const resolve = (index: number, guard: number): void => {
      if (done[index]) return;
      const parent = this.scrollerParent[index] ?? -1;
      let upX = 0;
      let upY = 0;
      if (parent >= 0 && parent !== index && guard < 64) {
        resolve(parent, guard + 1);
        upX = out[parent * 4] ?? 0;
        upY = out[parent * 4 + 1] ?? 0;
      }
      out[index * 4] = (own[index * 2] ?? 0) + upX;
      out[index * 4 + 1] = (own[index * 2 + 1] ?? 0) + upY;
      done[index] = 1;
    };
    for (let index = 0; index < count; index += 1) resolve(index, 0);
    return out;
  }

  /**
   * What `owner`'s items cover, in its own CSS px, `EMPTY` for none: a badge can hang over the
   * edge of a button. Null when it can't be told: something scrolls in the surface, or an item
   * hasn't got its anchor yet.
   */
  ownerSpan(owner: number): Box | null {
    if (this.ownerScrollers(owner).length) return null;
    if (!this.spans) {
      const spans = (this.spans = new Map<number, Box | null>());
      for (const item of this.items.values()) {
        if (item.owner === 0) continue;
        const known = spans.get(item.owner);
        if (known === null) continue;
        const anchor = this.anchors.get(item.key);
        if (!anchor) {
          spans.set(item.owner, null);
          continue;
        }
        const [x, y, sx, sy] = anchor;
        const [x0, y0, x1, y1] = paintedBox(item);
        spans.set(
          item.owner,
          union(known ?? EMPTY, [(x0 - x) / sx, (y0 - y) / sy, (x1 - x) / sx, (y1 - y) / sy]),
        );
      }
    }
    const span = this.spans.get(owner);
    return span === undefined ? EMPTY : span;
  }

  /** Index of the scroller whose movement an owner's surface already shows by moving. */
  ownerBaseScroller(owner: number): number {
    this.ensureTables();
    return this.baseScroller.get(owner) ?? 0;
  }

  /**
   * The scrollers, besides its base, that `owner`'s items and their clips move with: its content
   * looks the same on it until one of these moves against the base.
   */
  ownerScrollers(owner: number): readonly number[] {
    this.ensureTables();
    return this.innerScrollers.get(owner) ?? NONE;
  }

  /** The id the page gave the scroller at `index`: unlike the index, it never changes. */
  scrollerId(index: number): number {
    return this.scrollerIds[index] ?? 0;
  }

  /**
   * What moves the page's picture inside `read` (screen CSS px, inside `view`): the scrollers of
   * the items there and of the clips around them, unless the items only fill it with a color (a
   * page's own background). One object, rewritten by every call.
   */
  pageMovers(read: Box, view: Box, offsets: Float32Array): PageMovers {
    const { scrollers, flat } = this.movers;
    scrollers.length = 0;
    flat.length = 0;
    if (isEmpty(read)) return this.movers;
    this.ensureTables();
    if (this.pageGroupsAt !== this.pageVersion) this.buildPageGroups();
    // As far as the painter may grow an item (see `pageStamp`).
    const near = expand(read, 32);
    // Clear of an edge's anti-aliasing and of what sampling next to the read picks up.
    const all = intersect(expand(read, 2), view);
    for (const group of this.pageGroups) {
      if (!meets(group.bounds, offsets, group.scroller, near)) continue;
      if (!group.clips.every((clip) => meets(clip.rect, offsets, clip.scroller, near))) continue;
      const open = group.clips.every((clip) => holds(clip.even, offsets, clip.scroller, all));
      const before = flat.length;
      let moves = false;
      for (const item of group.items) {
        if (!meets(item.box, offsets, group.scroller, near)) continue;
        if (!open || !holds(item.even, offsets, group.scroller, all)) {
          moves = true;
          break;
        }
        flat.push(item.key);
      }
      if (!moves) continue;
      flat.length = before;
      for (const scroller of group.scrollers)
        if (!scrollers.includes(scroller)) scrollers.push(scroller);
    }
    if (scrollers.length > 1)
      scrollers.sort((one, other) => this.scrollerId(one) - this.scrollerId(other));
    if (flat.length > 1) flat.sort((one, other) => one - other);
    return this.movers;
  }

  /** Owner id to its slot in the owner table, as baked into the instances. */
  ownerSlots(): ReadonlyMap<number, number> {
    return this.slots;
  }

  /**
   * A change to an owner's items; for the page, `item` says where (null or none: anywhere), or
   * `box` when only part of it changed.
   */
  private bump(owner: number, item: Item | null = null, box: Box | null = null, film = false): void {
    if (owner !== 0) {
      this.spans = null;
      this.ownerVersions.set(owner, (this.ownerVersions.get(owner) ?? 0) + 1);
      return;
    }
    this.pageVersion += 1;
    const scroller = item?.scroller ?? 0;
    let x0 = 0;
    let y0 = 0;
    let x1 = 0;
    let y1 = 0;
    if (item) [x0, y0, x1, y1] = box ?? paintedBox(item);
    this.damage.push({
      version: this.pageVersion,
      scroller,
      scrollerIdx: this.scrollerIndex.get(scroller) ?? 0,
      global: !item,
      film,
      x0,
      y0,
      x1,
      y1,
    });
    if (this.damage.length > DAMAGE_LIMIT) {
      const dropped = this.damage.splice(0, DAMAGE_LIMIT / 2);
      this.damageFloor = dropped[dropped.length - 1]?.version ?? this.damageFloor;
      this.stillFloor = dropped.findLast((entry) => !entry.film)?.version ?? this.stillFloor;
    }
  }

  /**
   * Coast: where everything the page itself is made of has scrolled to. What scrolls inside a
   * surface (a list in a panel) is not in it, so the page and its blurs are kept meanwhile.
   */
  pageScroll(offsets: Float32Array): string {
    this.ensureTables();
    if (this.pageGroupsAt !== this.pageVersion) this.buildPageGroups();
    const scrollers = new Set(this.pageGroups.flatMap((group) => group.scrollers));
    return [...scrollers].map((at) => `${this.scrollerId(at)}@${offsets[at * 4]},${offsets[at * 4 + 1]}`).join(" ");
  }

  /**
   * The newest page version that changed anything inside `read` (screen CSS px), given this
   * frame's scroll offsets. Equal stamps mean the page looks the same there.
   * Coast: with `still`, the next frame of a film is no change.
   */
  pageStamp(read: Box, offsets: Float32Array, still = false): number {
    const floor = still ? this.stillFloor : this.damageFloor;
    if (!this.damage.length) return floor;
    // Coast: the boxes hold their shadows already (`paintedBox`), so only anti-aliasing may grow them.
    // Upstream's 32 px had every small glass near a card that moves drawn anew with each step.
    const reads = !isEmpty(read);
    const left = read[0] - EDGE;
    const top = read[1] - EDGE;
    const right = read[2] + EDGE;
    const bottom = read[3] + EDGE;
    // Versions rise along `damage`, so the newest entry that touches `read` is the stamp.
    for (let at = this.damage.length - 1; at >= 0; at -= 1) {
      const entry = this.damage[at];
      if (!entry || entry.version <= floor) break;
      if (still && entry.film) continue;
      if (entry.global) return entry.version;
      if (!reads) continue;
      const index = entry.scrollerIdx;
      const dx = offsets[index * 4] ?? 0;
      const dy = offsets[index * 4 + 1] ?? 0;
      const x0 = entry.x0 + dx;
      const y0 = entry.y0 + dy;
      const x1 = entry.x1 + dx;
      const y1 = entry.y1 + dy;
      if (x1 > x0 && y1 > y0 && x0 < right && left < x1 && y0 < bottom && top < y1)
        return entry.version;
    }
    return floor;
  }

  /**
   * Coast: where inside `read` the page changed after version `since` (screen CSS px), null when that is not known
   * or may be anywhere. `pageStamp` says whether it did.
   */
  pageDamage(read: Box, offsets: Float32Array, still: boolean, since: number): Box | null {
    if (since < (still ? this.stillFloor : this.damageFloor)) return null;
    const near = expand(read, EDGE);
    let all = EMPTY;
    for (let at = this.damage.length - 1; at >= 0; at -= 1) {
      const entry = this.damage[at];
      if (!entry || entry.version <= since) break;
      if (still && entry.film) continue;
      if (entry.global) return null;
      const dx = offsets[entry.scrollerIdx * 4] ?? 0;
      const dy = offsets[entry.scrollerIdx * 4 + 1] ?? 0;
      all = union(all, intersect(expand([entry.x0 + dx, entry.y0 + dy, entry.x1 + dx, entry.y1 + dy], EDGE), near));
    }
    return all;
  }

  /** Everything drawn inside `changed` clips, or clips nested in them. */
  private bumpClipped(changed: ReadonlySet<number>): void {
    const inside = new Map<number, boolean>();
    const within = (id: number): boolean => {
      if (id === 0) return false;
      const known = inside.get(id);
      if (known !== undefined) return known;
      inside.set(id, false);
      const clip = this.clips.get(id);
      const result = changed.has(id) || (clip !== undefined && within(clip.parent));
      inside.set(id, result);
      return result;
    };
    for (const item of this.items.values()) if (within(item.clip)) this.bump(item.owner, item);
  }

  private bumpAll(): void {
    this.bump(0, null);
    for (const owner of this.ownerVersions.keys()) this.bump(owner);
    for (const item of this.items.values())
      if (item.owner !== 0 && !this.ownerVersions.has(item.owner)) this.bump(item.owner);
  }

  private ensureTables(): void {
    if (this.scrollersStale) this.buildScrollers();
    if (this.clipsStale) this.buildClips();
  }

  private buildScrollers(): void {
    this.scrollersStale = false;
    this.clipsStale = true;
    this.pageGroupsAt = -1;
    const index = new Map<number, number>([[0, 0]]);
    const parentId: number[] = [-1];
    const add = (id: number, parent: number) => {
      if (index.has(id)) return;
      index.set(id, parentId.length);
      parentId.push(parent);
    };
    for (const scroller of this.scrollers.values())
      if (scroller.id !== 0) add(scroller.id, scroller.parent);
    // Items and clips may name scrollers the page never declared; they hang off the viewport.
    for (const item of this.items.values()) add(item.scroller, 0);
    for (const clip of this.clips.values()) add(clip.scroller, 0);
    this.scrollerIndex = index;
    this.scrollerIds = [...index.keys()];
    for (const entry of this.damage) entry.scrollerIdx = index.get(entry.scroller) ?? 0;
    this.scrollerParent = parentId.map((parent, at) => (at === 0 ? -1 : (index.get(parent) ?? 0)));
    this.scrollerDepth = this.scrollerParent.map((_, at) => {
      let depth = 0;
      for (let walk = at; walk > 0 && depth < 64; depth += 1) walk = this.scrollerParent[walk] ?? 0;
      return depth;
    });
    const base = new Map<number, number>();
    for (const item of this.items.values()) {
      if (item.owner === 0) continue;
      // Coast: a list that fills its surface scrolls in it, and does not take the surface along.
      // Without this, content that all stood in one list was painted where it stood before scrolling.
      let out = item.scroller;
      for (let within = this.scrollers.get(out); within && within.owner === item.owner; within = this.scrollers.get(out)) out = within.parent;
      const at = index.get(out) ?? 0;
      const current = base.get(item.owner);
      if (
        current === undefined ||
        (this.scrollerDepth[at] ?? 0) < (this.scrollerDepth[current] ?? 0)
      )
        base.set(item.owner, at);
    }
    this.baseScroller = base;
    const moving = new Map<number, Set<number>>();
    for (const item of this.items.values()) {
      if (item.owner === 0) continue;
      let set = moving.get(item.owner);
      if (!set) moving.set(item.owner, (set = new Set()));
      set.add(index.get(item.scroller) ?? 0);
      for (const clip of this.clipsAround(item.clip)) set.add(index.get(clip.scroller) ?? 0);
    }
    const inner = new Map<number, readonly number[]>();
    for (const [owner, set] of moving) {
      set.delete(base.get(owner) ?? 0);
      if (set.size) inner.set(owner, [...set]);
    }
    this.innerScrollers = inner;
  }

  /** A clip and those around it, innermost first. */
  private clipsAround(id: number): Clip[] {
    const chain: Clip[] = [];
    for (let at = id; at !== 0 && chain.length < 64;) {
      const clip = this.clips.get(at);
      if (!clip) break;
      chain.push(clip);
      if (clip.parent === at) break;
      at = clip.parent;
    }
    return chain;
  }

  private buildPageGroups(): void {
    this.pageGroupsAt = this.pageVersion;
    const index = this.scrollerIndex;
    const byScroller = new Map<number, Map<number, PageGroup>>();
    const groups: PageGroup[] = [];
    for (const item of this.items.values()) {
      if (item.owner !== 0) continue;
      let byClip = byScroller.get(item.scroller);
      if (!byClip) byScroller.set(item.scroller, (byClip = new Map()));
      let group = byClip.get(item.clip);
      const box = paintedBox(item);
      if (!group) {
        const scroller = index.get(item.scroller) ?? 0;
        const clips = this.clipsAround(item.clip).map(({ rect: own, radii, polygon, mask, turn, scroller: id }) => ({ own, rect: around(own, turn), radii, plain: !(polygon || mask || turn), id })).map(({ own, rect, radii, plain, id }) => ({
          scroller: index.get(id) ?? 0,
          rect: fromRect(rect.x, rect.y, rect.width, rect.height),
          even: plain ? insideOf(own, cornerReach(radii)) : EMPTY,
        }));
        const scrollers = [...new Set([scroller, ...clips.map((clip) => clip.scroller)])];
        group = { scroller, clips, scrollers, bounds: box, items: [] };
        byClip.set(item.clip, group);
        groups.push(group);
      } else group.bounds = union(group.bounds, box);
      group.items.push({ key: item.key, box, even: evenBox(item) });
    }
    this.pageGroups = groups;
  }

  private buildClips(): void {
    this.clipsStale = false;
    const index = new Map<number, number>();
    for (const clip of this.clips.values()) if (clip.id !== 0) index.set(clip.id, index.size);
    const clipFloats = Math.max(1, index.size) * 16;
    let vertexFloats = 0;
    for (const clip of this.clips.values()) {
      vertexFloats += (clip.polygon?.points.length ?? 0) * 2;
      if (clip.mask) vertexFloats += 4 + clip.mask.stops.length * 2;
    }
    const table = new Float32Array(clipFloats + vertexFloats);
    let vertex = clipFloats / 4;
    for (const clip of this.clips.values()) {
      const at = index.get(clip.id);
      if (at === undefined) continue;
      const o = at * 16;
      table[o] = clip.rect.x;
      table[o + 1] = clip.rect.y;
      table[o + 2] = clip.rect.width;
      table[o + 3] = clip.rect.height;
      writeFour(table, o + 4, clip.radii);
      table[o + 8] = this.scrollerIndex.get(clip.scroller) ?? 0;
      table[o + 9] = clip.parent === clip.id ? -1 : (index.get(clip.parent) ?? -1);
      if (clip.turn) writeFour(table, o + 12, [clip.turn.angle, clip.turn.x, clip.turn.y]);
      if (clip.mask) {
        const { axis, stops } = clip.mask;
        table[o + 10] = vertex;
        table[o + 11] = MASK_CLIP_TAG + stops.length / 2;
        table.set(axis, vertex * 4);
        vertex += 1;
        for (let i = 0; i < stops.length; i += 2, vertex += 1) {
          table[vertex * 4] = stops[i]!;
          table[vertex * 4 + 1] = stops[i + 1]!;
        }
      } else if (clip.polygon) {
        const { points, evenOdd } = clip.polygon;
        table[o + 10] = vertex;
        table[o + 11] = (evenOdd ? -1 : 1) * points.length / 2;
        for (let i = 0; i < points.length; i += 2, vertex += 1) {
          table[vertex * 4] = points[i]!;
          table[vertex * 4 + 1] = points[i + 1]!;
        }
      }
    }
    this.clipIndex = index;
    this.clipTable = table;
  }

  private build(atlas: Atlas): void {
    const byOwner = new Map<number, Item[]>();
    for (const item of this.items.values()) {
      let list = byOwner.get(item.owner);
      if (!list) byOwner.set(item.owner, (list = []));
      list.push(item);
    }
    let total = 0;
    for (const list of byOwner.values()) {
      list.sort((a, b) => a.order - b.order);
      for (const item of list) total += item.kind === "box" ? 1 + item.shadows.length : 1;
    }
    const needed = total * INSTANCE_FLOATS;
    if (this.instanceBacking.length < needed) {
      this.instanceBacking = new Float32Array(Math.max(needed, this.instanceBacking.length * 2));
    }
    const data = this.instanceBacking;
    data.fill(0, 0, needed);
    this.slots = new Map([[0, 0]]);
    for (const owner of byOwner.keys())
      if (!this.slots.has(owner)) this.slots.set(owner, this.slots.size);
    const groups = new Map<number, Group>();
    const bitmapOwners = new Map<number, Set<number>>();
    const itemSlots = new Map<number, ItemSlot>();
    let cursor = 0;
    for (const [owner, list] of byOwner) {
      const runs: Run[] = [];
      let runStart = cursor;
      let runPage = -1;
      const start = cursor;
      for (const item of list) {
        if (item.kind === "bitmap") {
          let owners = bitmapOwners.get(item.bitmap);
          if (!owners) bitmapOwners.set(item.bitmap, (owners = new Set()));
          owners.add(owner);
          const place = atlas.get(item.bitmap);
          if (!place) continue;
          const first = place.page - (place.page % PAGES_PER_DRAW);
          if (runPage !== -1 && runPage !== first) {
            runs.push({ start: runStart, count: cursor - runStart, page: runPage });
            runStart = cursor;
          }
          runPage = first;
          itemSlots.set(item.key, {
            start: cursor,
            count: 1,
            owner,
            order: item.order,
            kind: "bitmap",
            page: place.page,
          });
          this.writeBitmap(data, cursor, item, place);
          cursor += 1;
          continue;
        }
        const itemStart = cursor;
        // CSS paints the first shadow on top, so shadows go in reverse, all under the box.
        for (let s = item.shadows.length - 1; s >= 0; s -= 1) {
          const shadow = item.shadows[s];
          if (!shadow || shadow.color[3] <= 0) continue;
          this.writeShadow(data, cursor, item, s);
          cursor += 1;
        }
        const bordered = item.border.some((width) => width > 0) && item.borderColor[3] > 0;
        if (item.fill[3] > 0 || bordered) {
          // Overlay needs the destination as it looks at this exact painting order.
          if (item.overlay && cursor > runStart)
            runs.push({ start: runStart, count: cursor - runStart, page: runPage });
          this.writeBox(data, cursor, item);
          if (item.overlay) {
            runs.push({ start: cursor, count: 1, page: -1, overlay: true });
            runStart = cursor + 1;
            runPage = -1;
          }
          cursor += 1;
        }
        itemSlots.set(item.key, {
          start: itemStart,
          count: cursor - itemStart,
          owner,
          order: item.order,
          kind: "box",
          page: -1,
          ...(item.overlay ? { overlay: true as const } : {}),
        });
      }
      if (cursor > runStart)
        runs.push({ start: runStart, count: cursor - runStart, page: runPage });
      groups.set(owner, { owner, runs, count: cursor - start });
    }
    this.instanceData = data.subarray(0, cursor * INSTANCE_FLOATS);
    this.groups = groups;
    this.bitmapOwners = bitmapOwners;
    this.itemSlots = itemSlots;
  }

  private writeCommon(data: Float32Array, at: number, item: Item, kind: number): number {
    const o = at * INSTANCE_FLOATS;
    data[o] = item.rect.x;
    data[o + 1] = item.rect.y;
    data[o + 2] = item.rect.width;
    data[o + 3] = item.rect.height;
    writeFour(data, o + 4, item.radii);
    data[o + 20] = kind;
    data[o + 21] = item.clip === 0 ? -1 : (this.clipIndex.get(item.clip) ?? -1);
    data[o + 22] = this.scrollerIndex.get(item.scroller) ?? 0;
    data[o + 23] = item.opacity;
    const anchor = this.anchors.get(item.key);
    if (item.owner !== 0 && anchor) writeFour(data, o + 24, anchor);
    else {
      data[o + 24] = 0;
      data[o + 25] = 0;
      data[o + 26] = 1;
      data[o + 27] = 1;
    }
    // Owned items without an anchor yet are drawn as page-space items for this one frame.
    data[o + 28] = item.owner !== 0 && anchor ? (this.slots.get(item.owner) ?? 0) : 0;
    data[o + 29] = item.turn?.angle ?? 0;
    data[o + 30] = item.turn?.x ?? 0;
    data[o + 31] = item.turn?.y ?? 0;
    return o;
  }

  private writeBox(data: Float32Array, at: number, item: Item & { kind: "box" }): void {
    const o = this.writeCommon(data, at, item, item.overlay ? KIND_OVERLAY : KIND_BOX);
    writePremultiplied(data, o + 8, item.fill);
    writeFour(data, o + 12, item.border);
    writePremultiplied(data, o + 16, item.borderColor);
  }

  private writeShadow(
    data: Float32Array,
    at: number,
    item: Item & { kind: "box" },
    index: number,
  ): void {
    const shadow = item.shadows[index];
    if (!shadow) return;
    const o = this.writeCommon(data, at, item, KIND_SHADOW);
    data[o + 8] = 0;
    data[o + 9] = 0;
    data[o + 10] = 0;
    data[o + 11] = 0;
    // CSS blur radius is twice the Gaussian's standard deviation.
    data[o + 12] = shadow.blur / 2;
    data[o + 13] = shadow.spread;
    data[o + 14] = shadow.x;
    data[o + 15] = shadow.y;
    writePremultiplied(data, o + 16, shadow.color);
  }

  private writeBitmap(
    data: Float32Array,
    at: number,
    item: Item & { kind: "bitmap" },
    { x, y, pageWidth, pageHeight, page }: Placement,
  ): void {
    const o = this.writeCommon(data, at, item, KIND_BITMAP);
    const s = item.source;
    data[o + 8] = (x + s.x) / pageWidth;
    data[o + 9] = (y + s.y) / pageHeight;
    data[o + 10] = (x + s.x + s.width) / pageWidth;
    data[o + 11] = (y + s.y + s.height) / pageHeight;
    data[o + 12] = 1 / pageWidth;
    data[o + 13] = 1 / pageHeight;
    data[o + 14] = page % PAGES_PER_DRAW;
    // Coast: a turned one has edges that need smoothing.
    data[o + 15] = item.turn ? 1 : 0;
    // Coast: a picture has no ink, so the first of its places says how grey it is.
    data[o + 16] = item.grey ?? 0;
    data[o + 17] = 0;
    data[o + 18] = 0;
    data[o + 19] = 0;
  }
}

const NONE: readonly number[] = [];

/** Where an item paints, in capture coordinates: a box's shadows paint outside it. */
function paintedBox(item: Item): Box {
  const { x, y, width, height } = around(item.rect, item.turn);
  let reach = 0;
  if (item.kind === "box")
    for (const shadow of item.shadows)
      reach = Math.max(
        reach,
        (item.turn ? Math.hypot(shadow.x, shadow.y) : Math.max(Math.abs(shadow.x), Math.abs(shadow.y))) + shadow.blur + Math.max(0, shadow.spread),
      );
  return [x - reach, y - reach, x + width + reach, y + height + reach];
}

/**
 * Where a page item of one flat color changed when it only grew or shrank to the right or
 * downwards; null for any other change. A page's own background is resized with the viewport,
 * which a phone does as its toolbars fold away in the middle of a scroll.
 */
function resizedFlat(before: Item, after: Item): Box[] | null {
  if (before.kind !== "box" || after.kind !== "box" || after.owner !== 0 || before.turn || after.turn) return null;
  const a = before.rect;
  const b = after.rect;
  if (
    a.x !== b.x ||
    a.y !== b.y ||
    before.owner !== after.owner ||
    before.order !== after.order ||
    before.scroller !== after.scroller ||
    before.clip !== after.clip ||
    before.opacity !== after.opacity ||
    before.fill.some((channel, index) => channel !== after.fill[index]) ||
    !isPlain(before) ||
    !isPlain(after)
  )
    return null;
  const right = Math.max(a.width, b.width);
  const bottom = Math.max(a.height, b.height);
  const strips: Box[] = [];
  if (a.width !== b.width)
    strips.push([b.x + Math.min(a.width, b.width), b.y, b.x + right, b.y + bottom]);
  if (a.height !== b.height)
    strips.push([b.x, b.y + Math.min(a.height, b.height), b.x + right, b.y + bottom]);
  return strips;
}

/** Whether a box is its fill alone: square corners, no border, no shadow. */
function isPlain(box: Item & { kind: "box" }): boolean {
  return (
    box.shadows.length === 0 &&
    box.radii.every((radius) => radius === 0) &&
    box.border.every((width) => width === 0)
  );
}

/** Where a box paints nothing but its fill, in capture coordinates; empty if nowhere. */
function evenBox(item: Item): Box {
  if (item.kind !== "box" || item.turn) return EMPTY;
  // A shadow is cut out where the box is, but shows through its anti-aliased edge.
  return insideOf(item.rect, cornerReach(item.radii) + Math.max(...item.border));
}

function insideOf(rect: Rect, by: number): Box {
  return [rect.x + by, rect.y + by, rect.x + rect.width - by, rect.y + rect.height - by];
}

/** Whether `box`, moved with its scroller, reaches into `area`. */
function meets(box: Box, offsets: Float32Array, scroller: number, area: Box): boolean {
  const dx = offsets[scroller * 4] ?? 0;
  const dy = offsets[scroller * 4 + 1] ?? 0;
  return (
    box[0] + dx < area[2] && area[0] < box[2] + dx && box[1] + dy < area[3] && area[1] < box[3] + dy
  );
}

/** Whether `box`, moved with its scroller, holds all of `area`. */
function holds(box: Box, offsets: Float32Array, scroller: number, area: Box): boolean {
  const dx = offsets[scroller * 4] ?? 0;
  const dy = offsets[scroller * 4 + 1] ?? 0;
  return (
    box[0] + dx <= area[0] &&
    box[1] + dy <= area[1] &&
    box[2] + dx >= area[2] &&
    box[3] + dy >= area[3]
  );
}

export function surfaceScale(surface: SurfacePlace): [number, number] {
  const sx = surface.size.width > 0 ? surface.screen.width / surface.size.width : 1;
  const sy = surface.size.height > 0 ? surface.screen.height / surface.size.height : 1;
  return [sx || 1, sy || 1];
}

function writeFour(data: Float32Array, o: number, values: readonly number[]): void {
  data[o] = values[0] ?? 0;
  data[o + 1] = values[1] ?? 0;
  data[o + 2] = values[2] ?? 0;
  data[o + 3] = values[3] ?? 0;
}

function writePremultiplied(data: Float32Array, o: number, color: Rgba): void {
  const a = color[3];
  data[o] = color[0] * a;
  data[o + 1] = color[1] * a;
  data[o + 2] = color[2] * a;
  data[o + 3] = a;
}

function sameClip(a: Clip, b: Clip): boolean {
  return (
    a.parent === b.parent &&
    a.scroller === b.scroller &&
    a.rect.x === b.rect.x &&
    a.rect.y === b.rect.y &&
    a.rect.width === b.rect.width &&
    a.rect.height === b.rect.height &&
    a.radii.every((radius, index) => radius === b.radii[index]) &&
    sameClipPolygon(a.polygon, b.polygon) &&
    sameClipMask(a.mask, b.mask) &&
    sameTurn(a.turn, b.turn)
  );
}
