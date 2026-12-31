import {
  DEFAULT_REFLECTION_EDGE, REFLECTION_EDGES, type Appearance, type BoxShadow, type Material, type MaterialKind,
  type ReflectionEdges, type Rgba,
} from "../protocol";

/**
 * The glass materials.
 *
 * How the worker reads these numbers (render/shaders/glass.frag.glsl):
 * - `frost` is the Gaussian sigma of the blurred backdrop, CSS px, averaged on 4 px cells in a
 *   gamma that favours the lighter (light glass, 1.4) or darker (dark glass, 0.8) detail.
 * - The rim bends what is behind it inward: a point `depth` px inside the edge looks
 *   a circular lens profile, with the red and blue channels split by
 *   `dispersion` of that.
 * - The face's tone on luma: `seen + lift + luma × (gain − curve × luma) − luma`, then
 *   saturation around the new luma. The dark face keeps shadows deep and rolls off bright
 *   highlights. The light face leaves room for color even over a white page.
 * - Lighting: two thin specular rims from a light straight above (`shine`), a sheen just
 *   inside the lit edges, a faint shade inside the top and the flanks, and a hairline just
 *   outside the edge, darkest on the flanks.
 *
 * Clear glass is the same glass without frost and without tone: sharp, refracting, lit.
 */
export interface MaterialOptions {
  readonly kind: MaterialKind;
  readonly appearance: Appearance;
  /** Border box size, CSS px. */
  readonly width: number;
  readonly height: number;
  readonly tint: Rgba | null;
  /**
   * Glass that floats above the content (menus, popovers, dialogs) casts the deeper shadow
   * those cast.
   */
  readonly floating?: boolean;
  /** How tinted regular glass is (see `TintAmount`). Default: "default", 0.5. */
  readonly tintAmount?: TintAmount;
  /**
   * 0..1: how far the shadow has moved from resting glass's towards floating glass's, as a
   * button's does while it opens into a menu panel.
   */
  readonly shadowLift?: number;
}

/**
 * How tinted regular glass is: from 0, "clear" (more of what is behind shows through, sharper), to 1, "tinted" (frostier, a
 * milkier face in light, a darker one in dark). "default" is 0.5. Only regular glass takes it: the clear material is a different glass, for
 * controls over media.
 */
export type TintAmount = number | "clear" | "default" | "tinted";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A `TintAmount` as a number in 0..1. */
export function tintAmountOf(amount: TintAmount | undefined): number {
  if (amount === "clear") return 0;
  if (amount === "tinted") return 1;
  if (amount === undefined || amount === "default" || !Number.isFinite(amount)) return 0.5;
  return clamp01(amount);
}

/** Frost (Gaussian sigma, CSS px) of clear glass on floating panels, which carry text. */
export const CLEAR_PANEL_FROST = 3;

/** 0 at a control's size (64 px and under), 1 at a panel's (160 px and over). */
export function panelAmount(size: number): number {
  return clamp01((size - 64) / 96);
}

/** UiUi's clear and regular inner refraction profiles. The worker stores pull
 * relative to the half extent. Zero falloff selects the circular section. */
function rim(shorter: number, clear: boolean) {
  return {
    bezel: Math.min(20, shorter * (clear ? 0.36 : 0.25)),
    pull: Math.min(clear ? 1.3 : 1, 120 / shorter),
    falloff: 0,
    dispersion: clear ? 0.22 : 0,
  };
}

/**
 * Regular glass lets none of the sharp backdrop through: mixing it in at the rim read as clear
 * glass around a frosted middle. The material keeps the switch for experiments.
 */
const SHARP = {
  light: { sharp: 0, rimSharp: 0 },
  dark: { sharp: 0, rimSharp: 0 },
} as const;

/** The lighting, per appearance. */
const LIGHTING = {
  light: { shine: 0.165, sheen: 0.099, hairline: 0.34, hairlineCap: 0.3 },
  dark: { shine: 0.22, sheen: 0.0825, hairline: 0.34, hairlineCap: 0 },
} as const;

/** Regular glass's face, per appearance, at tint amount 0.5. */
const FACE = {
  light: { frost: 10, lift: 128 / 255, gain: 0.55, curve: 0.06, saturation: 1.2 },
  dark: { frost: 10, lift: 30 / 255, gain: 0.83, curve: 0.405, saturation: 1.3 },
} as const;

export function resolveMaterial(options: MaterialOptions): Material {
  const { kind, appearance, tint } = options;
  const dark = appearance === "dark";
  const shorter = Math.max(1, Math.min(options.width, options.height));
  const panel = options.floating ? 1 : panelAmount(shorter);
  const lighting = LIGHTING[appearance];
  const lifted = clamp01(options.shadowLift ?? 0);
  const shadow = options.floating
    ? floatingShadow(dark)
    : lifted > 0
      ? mixShadow(restingShadow(panel), floatingShadow(dark), lifted)
      : restingShadow(panel);

  if (kind === "clear") {
    return {
      kind,
      appearance,
      frost: options.floating ? CLEAR_PANEL_FROST : 0,
      ...rim(shorter, true),
      sharp: 0,
      rimSharp: 0,
      lift: 0,
      gain: 1,
      curve: 0,
      saturation: 1,
      ...lighting,
      tint,
      dim: 0,
      shadow,
    };
  }

  // The amount moves the face around the default (its middle): towards less frost and a fainter
  // face at the clear end, more frost and a stronger face at the tinted end.
  const amount = tintAmountOf(options.tintAmount);
  const face = FACE[appearance];
  const t = amount - 0.5;
  const range = 1 - (dark ? 0.3 : 0.5) * t;
  return {
    kind,
    appearance,
    frost: face.frost * (1 + 0.8 * t),
    ...rim(shorter, false),
    ...SHARP[appearance],
    lift: dark ? face.lift : clamp01(face.lift * (1 + 0.5 * t)),
    // Scale the whole curve so that increasing tint can't invert the highlights.
    gain: face.gain * range,
    curve: face.curve * range,
    saturation: face.saturation * (1 - 0.4 * t),
    ...lighting,
    shine: dark ? 0.275 : 0.198,
    hairline: dark ? 0.46 : 0.38,
    tint,
    dim: 0,
    shadow,
  };
}

/** Controls cast a faint, tight shadow; larger glass a softer, wider one. */
function restingShadow(panel: number): BoxShadow {
  const sigma = lerp(2.2, 12, panel);
  return {
    x: 0,
    y: lerp(7, 8, panel),
    blur: sigma * 2,
    spread: 0,
    color: [0, 0, 0, lerp(0.012, 0.06, panel)],
  };
}

function mixShadow(a: BoxShadow, b: BoxShadow, t: number): BoxShadow {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    blur: lerp(a.blur, b.blur, t),
    spread: lerp(a.spread, b.spread, t),
    color: [0, 0, 0, lerp(a.color[3], b.color[3], t)],
  };
}

/** An open panel's shadow. */
function floatingShadow(dark: boolean): BoxShadow {
  return { x: 0, y: 8, blur: 48, spread: 0, color: [0, 0, 0, dark ? 0.18 : 0.12] };
}

/**
 * How far a surface's drawing reaches past its border box: its shadow, and the ring a lifted
 * lens casts. Use it (rounded up) as the surface's bleed so nothing is cut off.
 */
export function materialReach(material: Material, lensHeight = 0, shadowSigmas = 2.5): number {
  let reach = 2;
  const shadow = material.shadow;
  if (shadow && shadow.color[3] > 0) {
    const sigma = shadow.blur / 2;
    reach = Math.max(
      reach,
      shadowSigmas * sigma + Math.max(Math.abs(shadow.x), Math.abs(shadow.y)) + Math.max(0, shadow.spread),
    );
  }
  if (lensHeight > 0) {
    const fit = Math.min(1.5, Math.max(0.25, lensHeight / 2 / 42));
    reach = Math.max(reach, 2.5 * 9 * fit + 6 * fit);
  }
  return Math.ceil(reach);
}

/** Coast: a tint over a `cover`, as one. */
function laid(tint: Rgba | null, cover: Rgba): Rgba {
  if (!tint || !tint[3]) return cover;
  const alpha = tint[3] + cover[3] * (1 - tint[3]), mix = (i: 0 | 1 | 2) => (tint[i] * tint[3] + cover[i] * cover[3] * (1 - tint[3])) / alpha;
  return [mix(0), mix(1), mix(2), alpha];
}

/** Optional Coast material-lab controls. Undefined values leave the upstream preset intact. */
export interface OpticalTuning {
  /** Coast: a colour over what is behind, laid on as the page does it, under its tint. It has no say in the tone of the words. */
  readonly cover?: Rgba;
  /** Absolute frost blur in CSS pixels, applied after backdrop adaptation. */
  readonly frost?: number;
  /** Floor for frost in CSS pixels, without reducing the preset or adaptive blur. */
  readonly minimumFrost?: number;
  readonly frostSpread?: number;
  /** Lower blur sample for cloud frost, CSS px. Zero uses the sharp backdrop. */
  readonly frostLow?: number;
  readonly progressiveBlur?: number;
  readonly progressiveAngle?: number;
  /** -1 builds the blur early; +1 holds clear longer. */
  readonly progressiveCurve?: number;
  /** Coast: how much of its strong end is past the edge of the screen, CSS px. The curve is complete before that, so what is in sight follows all of it at any size. */
  readonly progressiveOver?: number;
  /** Coast: a blur that is a sliver first and grows into the whole where it stands: how deep the sliver is in CSS px, how much of it there is, and how far it is on its way to the whole, both from 0 to 1. */
  readonly progressiveSliver?: readonly [number, number, number];
  /** Coast: lets the blur's opacity fall off towards a side, on the same curve: left, top, right, bottom, in multiples of the blur's own depth. */
  readonly progressiveFalloff?: readonly [number, number, number, number];
  /** Opt-in cloud peak over the current preset and adaptive frost, CSS px. */
  readonly cloudFrostMax?: number;
  readonly frostTexture?: number;
  /** Apply surface texture in proportion to the local frost coverage. */
  readonly textureFollowsFrost?: boolean;
  /** Surface: none (0), satin (1), reeded (2), hammered (3), water (4), cross-reeded (5), seeded (6), rain (7), prismatic (8), glue-chip (9), linen (10), cast glass (11). */
  readonly textureStyle?: number;
  /** Pattern size multiplier, independent of refraction amplitude. Default 1. */
  readonly textureScale?: number;
  readonly bezel?: number;
  /** Zero keeps the circular rim; a positive value selects the power falloff. */
  readonly falloff?: number;
  /** Blend around the stock circular rim without changing its width or maximum bend. */
  readonly rimProfile?: number;
  readonly bend?: number;
  readonly dispersion?: number;
  readonly shine?: number;
  /** Independent sheen multiplier; omitted follows the shine multiplier. */
  readonly sheen?: number;
  /** Fixed light axis in clockwise screen degrees from the top. */
  readonly lightAngle?: number;
  readonly reflectionEdges?: ReflectionEdges;
  readonly reflectionFrost?: number;
  readonly blackLift?: number;
  readonly contrast?: number;
  readonly highlightRolloff?: number;
  readonly saturation?: number;
  /** Signed bias around neutral (0); negative favours shadows, positive favours highlights. */
  readonly blurBlend?: number;
  /** A floor on the same neutral dimming layer used by adaptive tint. */
  readonly dimming?: number;
  /** Preview-only fade weights for the Clear material's adaptive contributions. */
  readonly adaptiveTintWeight?: number;
  readonly adaptiveBlurWeight?: number;
  readonly outline?: number;
  readonly outlineCaps?: number;
  readonly shadow?: number;
  readonly shadowBlur?: number;
  readonly shadowSpread?: number;
  readonly shadowX?: number;
  readonly shadowY?: number;
}

/** The reflection-only filter is unused when all four edges are effectively off. */
export function reflectionFrostOf(material: Material): number {
  const frost = material.reflectionFrost ?? 0;
  if (frost < 0.5) return 0;
  return REFLECTION_EDGES.some((side) => {
    const edge = material.reflectionEdges?.[side] ?? DEFAULT_REFLECTION_EDGE;
    return edge[0] > 0 || edge[1] > 0;
  }) ? frost : 0;
}

export function tuneMaterial(material: Material, tuning?: OpticalTuning): Material {
  if (!tuning) return material;
  const bounded = (value: number | undefined, fallback: number, min: number, max: number) =>
    value !== undefined && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  const shine = bounded(tuning.shine, 1, 0, 2);
  const sheen = bounded(tuning.sheen, shine, 0, 2);
  const shadow = bounded(tuning.shadow, 1, 0, 5);
  const cast = material.shadow;
  const falloff = bounded(tuning.falloff, -1, 0, 12);
  // The shader uses (cos(angle), -sin(angle)). Match the default upward light at 0°.
  const angle = tuning.lightAngle;
  const fixed = angle !== undefined && Number.isFinite(angle)
    ? ((90 - (angle % 360)) * Math.PI) / 180 : undefined;
  const spread = tuning.frostSpread === undefined ? undefined : bounded(tuning.frostSpread, 0, 0, 1);
  const adaptiveFrost = material.frost * bounded(tuning.adaptiveBlurWeight, 1, 0, 1);
  const baseFrost = Math.max(bounded(tuning.frost, adaptiveFrost, 0, 64), bounded(tuning.minimumFrost, 0, 0, 64));
  const cloudMax = (spread ?? 0) > 0 ? bounded(tuning.cloudFrostMax, -1, 0, 64) : -1;
  const lowFrost = cloudMax >= 0 ? baseFrost : tuning.frostLow;
  let reflectionEdges: ReflectionEdges | undefined;
  for (const side of REFLECTION_EDGES) {
    const edge = tuning.reflectionEdges?.[side];
    if (!edge) continue;
    (reflectionEdges ??= {})[side] = [
      bounded(edge[0], 1, 0, 2), bounded(edge[1], 1, 0, 2),
      bounded(edge[2], 1, 0.25, 3), bounded(edge[3], 1, 0.25, 3),
    ];
  }

  return {
    ...material,
    ...(fixed === undefined ? {} : { lightAngle: fixed }),
    ...(spread === undefined || (tuning.cloudFrostMax !== undefined && spread === 0) ? {} : { frostSpread: spread }),
    ...(tuning.progressiveBlur === undefined ? {} : { progressiveBlur: bounded(tuning.progressiveBlur, 0, 0, 32) }),
    ...(tuning.progressiveCurve === undefined ? {} : { progressiveCurve: bounded(tuning.progressiveCurve, 0, -1, 1) }),
    ...(tuning.progressiveOver === undefined ? {} : { progressiveOver: bounded(tuning.progressiveOver, 0, 0, 512) }),
    ...(tuning.progressiveSliver === undefined ? {} : { progressiveSliver: [bounded(tuning.progressiveSliver[0], 0, 0, 512), bounded(tuning.progressiveSliver[1], 1, 0, 1), bounded(tuning.progressiveSliver[2], 1, 0, 1)] as [number, number, number] }),
    ...(tuning.progressiveFalloff === undefined ? {} : { progressiveFalloff: tuning.progressiveFalloff.map((side) => bounded(side, 0, 0, 8)) as [number, number, number, number] }),
    ...(tuning.progressiveAngle === undefined ? {} : { progressiveAngle: bounded(tuning.progressiveAngle, 90, 0, 360) }),
    ...(lowFrost === undefined ? {} : { frostLow: bounded(lowFrost, 0, 0, 64) }),
    ...(tuning.frostTexture === undefined ? {} : { frostTexture: bounded(tuning.frostTexture, 0, 0, 1) }),
    ...(tuning.textureFollowsFrost ? { textureFollowsFrost: true } : {}),
    ...(tuning.textureStyle === undefined ? {} : { textureStyle: Math.round(bounded(tuning.textureStyle, 0, 0, 11)) }),
    ...(tuning.textureScale === undefined ? {} : { textureScale: bounded(tuning.textureScale, 1, 0.5, 2.5) }),
    ...(tuning.rimProfile === undefined ? {} : { rimProfile: bounded(tuning.rimProfile, 0, -1, 1) }),
    frost: Math.max(baseFrost, cloudMax),
    falloff: falloff < 0 ? material.falloff : falloff === 0 ? 0 : Math.max(0.5, falloff),
    bezel: bounded(tuning.bezel, material.bezel, 1, 60),
    pull: material.pull * bounded(tuning.bend, 1, 0, 2),
    dispersion: bounded(tuning.dispersion, material.dispersion, 0, 0.6),
    dim: Math.max(material.dim * bounded(tuning.adaptiveTintWeight, 1, 0, 1), bounded(tuning.dimming, 0, 0, 0.6)),
    lift: bounded(tuning.blackLift, material.lift, 0, 1),
    gain: bounded(tuning.contrast, material.gain, 0, 2),
    curve: bounded(tuning.highlightRolloff, material.curve, 0, 1),
    saturation: bounded(tuning.saturation, material.saturation, 0, 2),
    ...(tuning.blurBlend === undefined ? {} : { blurGamma: 1 + bounded(tuning.blurBlend, 0, -0.5, 0.8) }),
    ...(tuning.cover ? { tint: laid(material.tint, tuning.cover), tintFlat: true } : {}),
    hairline: bounded(tuning.outline, material.hairline, 0, 1),
    hairlineCap: bounded(tuning.outlineCaps, material.hairlineCap, 0, 1),
    shine: material.shine * shine,
    sheen: material.sheen * sheen,
    ...(reflectionEdges === undefined ? {} : { reflectionEdges }),
    ...(tuning.reflectionFrost === undefined ? {} : { reflectionFrost: bounded(tuning.reflectionFrost, 0, 0, 16) }),
    shadow: !cast || !shadow ? null : {
      x: bounded(tuning.shadowX, cast.x, -40, 40),
      y: bounded(tuning.shadowY, cast.y, -40, 40),
      blur: bounded(tuning.shadowBlur, cast.blur, 0, 64),
      spread: bounded(tuning.shadowSpread, cast.spread, -12, 32),
      color: [cast.color[0], cast.color[1], cast.color[2], Math.min(1, cast.color[3] * shadow)],
    },
  };
}
