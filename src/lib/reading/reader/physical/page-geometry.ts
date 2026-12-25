import type { BindingKind, PageGrab, PageOptions } from './model.ts';
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
export const pageMeshSegments = Object.freeze({ width: 96, height: 24 });
// Keep the original hit, then steer the active curl height with vertical
// travel in page-height units. Top, middle and bottom form one continuous
// range rather than switching between separate turn shapes. Steering opposes
// pointer travel: pulling a top corner down preserves its top-corner curl.
export const curlGrabHeight = (grab: PageGrab | undefined) => clamp((grab?.v ?? .5) - (grab?.pullY ?? 0), 0, 1);
// Concentrate the existing mesh subdivisions around the narrow binding fold.
export const hingeSample = (u: number) => u * u;
// Depth separation and turn clearance begin away from the shared gutter.
export function gutterWeight(u: number) {
  const t = clamp(u / .08, 0, 1);
  return t * t * (3 - 2 * t);
}
export const maxPageCurl = 4;
export function pageDimensions(kind: BindingKind, width: number, height: number) {
  const scale = kind === 'book' ? .985 : 1;
  return { width: width * scale, height: height * scale };
}
export const paperEdgeLinesPerTile = 32;
// A fixed physical pitch adds more visible layers as a stack gets thicker.
export const paperEdgeRepeat = (depth: number, height: number) => Math.max(0, depth) / (height * .0004 * paperEdgeLinesPerTile);
// Spread the fold further into the existing footprint for a gentler shoulder,
// including a small minimum so ordinary thin comics get the relaxed curve too.
export const comicSpineWidth = (width: number, depth: number) => Math.min(width * .2, Math.max(width * .008, depth * .75));
export function comicSpineProfile(distance: number, offset: number, halfDepth: number, taperWidth: number, skin: number) {
  const radius = Math.min(taperWidth * .3, halfDepth * .8, Math.max(taperWidth * .04, halfDepth * .1, halfDepth * skin * 2));
  const controlZ = Math.min(halfDepth * .8, Math.sqrt(radius * taperWidth * .45 / 1.5));
  const controlX = Math.min(taperWidth * .45, 1.5 * controlZ * controlZ / radius);
  // Parameterize the bevel by projected distance, rather than Bézier time.
  // Keeping the outer face's X coordinate fixed also keeps its printed image
  // at the original scale, without changing UVs during opening or closing.
  let t = clamp(distance / taperWidth, 0, 1);
  if (t > 0 && t < 1) {
    let low = 0, high = 1;
    for (let i = 0; i < 18; i++) {
      const middle = (low + high) / 2, x = middle * middle * (3 * controlX + (taperWidth - 3 * controlX) * middle);
      if (x < distance)
        low = middle;
      else
        high = middle;
    }
    t = (low + high) / 2;
  }
  const s = 1 - t;
  const fraction = clamp(offset / halfDepth, -1, 1);
  const z = 3 * s * s * t * controlZ + (3 * s * t * t + t * t * t) * halfDepth;
  return {
    x: radius * Math.sqrt(Math.max(0, 1 - fraction * fraction)) * s * s,
    z: offset * z / halfDepth,
  };
}
// Paper keeps one broad bend. Its tightest point never drops below this share
// of the page width, or the smaller one while a pull rolls a corner in.
export const minBendRadius = .28;
export const minPulledRadius = .14;
// Gauss-Legendre nodes and weights on 0..1, for the length of the bent strip.
const bendNodes = [.0337652429, .1693953068, .3806904070, .6193095930, .8306046932, .9662347571];
const bendWeights = [.0856622462, .1803807865, .2339569673, .2339569673, .1803807865, .0856622462];
const smooth = (t: number) => t * t * (3 - 2 * t);
/** The slope of the sheet at the binding and, further along, at its free edge.
* The edge leads while the page is lifted and carried over. The binding catches
* up as it comes down, so the edge is the last part to land and never slides.
*/
export function pageTurnAngles(progress: number, { width, stiffness = 0, bendScale = 1, curl = .45, corner = 0, grab }: PageOptions) {
  const p = clamp(progress, 0, 1), envelope = p === 0 || p === 1 ? 0 : Math.sin(Math.PI * p);
  const flex = clamp(bendScale, 0, 1) * Math.min(1.2, (1 - clamp(stiffness, 0, 1)) / .6);
  // Pulling up or down first rolls the held corner in along the bottom or top.
  // After half a page-height the binding stops that roll, so further travel
  // swings the bend round and brings the rest of the free edge over with it.
  // Both ease off as the page comes down, so a pulled edge still lands last.
  const pull = Math.abs(grab?.pullY ?? 0), held = Math.sqrt(envelope) * (1 - smooth(clamp((p - .25) * 2, 0, 1)));
  const rolled = clamp(pull * 2, 0, 1) * held, swung = smooth(clamp(pull * 2 - 1, 0, 1)) * held;
  const lead = (.32 - .19 * p) * (.35 + clamp(curl, 0, maxPageCurl) / 3) / .5;
  const lift = flex * swung * .25;
  const root = p + flex * (smooth(p) ** 1.7 - p) + lift, edge = Math.min(1, p + flex * (envelope * lead + rolled * .9) + lift);
  const height = curlGrabHeight(grab ?? { v: (1 + clamp(corner, -1, 1)) / 2 });
  // The bend runs diagonally from the held corner and straightens on the way.
  const axis = (2 * height - 1) * .95 * (1 - p) * (1 - .7 * swung), length = Math.cos(axis) * width;
  // Ease into the tightest bend paper allows instead of folding past it.
  const radius = minBendRadius + (minPulledRadius - minBendRadius) * rolled;
  const bend = Math.PI * (edge - root), limit = length / (1.5 * radius * width);
  return { root: Math.PI * root, bend: bend / (1 + (bend / limit) ** 4) ** .25, axis, length };
}
/** One wide bend carries the page over, like a sheet held by its free edge.
* u=0 is the fixed spine, u=1 the free edge; v=0 bottom, v=1 top.
* The part beside the binding stays planar. From there the curvature grows and
* fades smoothly along the sheet, which keeps its printed length throughout.
*/
export function samplePage(u: number, v: number, progress: number, options: PageOptions) {
  const { width, height, side = 1, restCurl = .085 } = options;
  u = clamp(u, 0, 1);
  v = clamp(v, 0, 1);
  const { root, bend, axis, length } = pageTurnAngles(progress, options);
  const c = Math.cos(root), s = Math.sin(root), ax = Math.cos(axis), ay = Math.sin(axis);
  let x = u * width, y = (v - .5) * height, z = 0, dx = 1, dy = 0, dz = 0, nx = 0, ny = 0, nz = 1;
  // The bend starts where its diagonal clears the whole binding edge.
  const distance = ax * x + ay * y - Math.abs(ay) * height / 2;
  if (u > 0 && distance > 0 && bend !== 0) {
    const t = Math.min(1, distance / length), angle = bend * smooth(t);
    let along = 0;
    for (let i = 0; i < bendNodes.length; i++) {
      const at = bend * smooth(t * bendNodes[i]);
      along += bendWeights[i] * Math.cos(at);
      z += bendWeights[i] * Math.sin(at);
    }
    const shift = along * distance - distance;
    x += ax * shift;
    y += ay * shift;
    z *= distance;
    dx = 1 + ax * ax * (Math.cos(angle) - 1);
    dy = ax * ay * (Math.cos(angle) - 1);
    dz = ax * Math.sin(angle);
    nx = -ax * Math.sin(angle);
    ny = -ay * Math.sin(angle);
    nz = Math.cos(angle);
  }
  const projectedX = c * x - s * z, lift = s * x + c * z, restU = clamp(Math.abs(projectedX) / width, 0, 1);
  // The resting bow belongs to a sheet lying on the stack. It fades with height,
  // or a page crossing above the binding would be creased where the bows meet.
  const near = (width * .15) ** 2, rise = width * restCurl * restU * (1 - restU) * near / (near + lift * lift);
  return { x: u === 0 ? 0 : side * projectedX, y, z: lift + rise,
    tx: side * (c * dx - s * dz), ty: dy, tz: s * dx + c * dz,
    nx: side * (c * nx - s * nz), ny, nz: s * nx + c * nz };
}
// The same sampler keeps permanent covers, printed sheets and their blocks
// on one continuous surface. Resting bows keep their fixed printed footprint.
export const layerRestCurl = (value: number) => clamp(value, 0, maxPageCurl) * .18;
export const sampleLeaf = samplePage;
// Start an opening cover in its closed frame, curling upward from the
// selected free edge. Both covers use this mirror of the ordinary turn;
// reversing the closing deformation would begin at the end of its curl.
export function sampleOpeningLeaf(u: number, v: number, fold: number, options: PageOptions) {
  const p = sampleLeaf(u, v, 1 - fold, options);
  return { ...p, x: u === 0 ? 0 : -p.x, tx: -p.tx, ny: -p.ny, nz: -p.nz };
}
// DC's 100-page Giant format is the large-comic reference, not a physical
// printing standard. Use normalized reader pages, including cover faces.
export const comicThicknessBounds = Object.freeze({ min: .5, max: 3, referencePages: 100 });
export const comicThicknessPercent = (count: number) => clamp(count / comicThicknessBounds.referencePages * comicThicknessBounds.max, comicThicknessBounds.min, comicThicknessBounds.max);
export const comicThickness = (count: number, height: number) => height * comicThicknessPercent(count) / 100;
// Paper keeps the same resting curve in either binding. Only cover hinges
// control how that curve flattens during closing.
export function restingPageCurl(curl: number, frontFold = 0, backFold = 0) {
  const strength = clamp(curl, 0, maxPageCurl);
  return (.055 + Math.min(strength, 1) * .06 + Math.max(0, strength - 1) * .18) * (1 - Math.max(frontFold, backFold)) ** 2;
}
