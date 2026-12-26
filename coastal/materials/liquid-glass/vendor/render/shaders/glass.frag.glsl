#version 300 es
// The base image of one glass surface. Lifted tabs disperse this image in a second pass.
//
// Coordinates: "local" is the surface's own untransformed CSS px (0, 0 at the border box's top
// left, y down), where shapes live. The backdrop is a viewport-sized texture in screen CSS px;
// local maps to screen by the surface's current transform (a scale and an offset).
//
// Shapes come in three groups, in this order in the arrays:
//   body   [0, uBodyEnd)          glass melted together with smooth-min: bodies and buttons
//   lenses [uBodyEnd, uLensEnd)   glass above the bodies that refracts them (tab lens, thumbs)
//   pills  [uLensEnd, uPillEnd)   flat ink laid on the body under its labels (selection pill)
//
// Variants compiled from this source via #define (selected per surface by shape composition):
//   GLASS_SINGLE   1 body, 0 lenses, 0 pills (surfaces, buttons, dialogs, settled menus/selects)
//   GLASS_PILLS    1 body, 0 lenses, >=1 pills (resting tab bar / segmented)
//   GLASS_SLIDER   0 bodies, 1 slider thumb, 0 pills
//   GLASS_SWITCH   0 bodies, 1 switch toggle thumb, 0 pills
//   GLASS_BAR      1 body, 1 non-thumb lens, >=0 pills (lifted tab bar / segmented)
//   GLASS_MULTI    0 or >1 bodies, 0 lenses, 0 pills (groups, split toolbars, morphing menus)
//   GLASS_EXTENDED general fallback
//   GLASS_SHADOW   exterior of large opaque bodies without lenses
//
// Functions keep a single return and set every out parameter up front. With early returns in
// `cornerDistance`, D3D11's compiler (FXC) emits bytecode its own validator rejects (X8000), and
// ANGLE then compiles the variant up to three times and keeps an unoptimized one. Textures have
// no mips, so textureLod reads what texture would, without gradients inside the branches.
//
// Output is premultiplied. Inside glass it is opaque; outside, shadows and the outline are
// black with the alpha that darkens whatever is behind by the right amount, so the canvas can
// sit over the live page.
precision highp float;
precision highp int;

#ifdef GLASS_PROGRESSIVE
#define GLASS_SINGLE
#endif

#ifdef GLASS_SHADOW
#define GLASS_MULTI
#endif

#ifdef GLASS_COMPACT_BAR
#define GLASS_PILLS
float lensSelection = 0.0;
vec2 lensLabelAt;
#endif

out vec4 outColor;

uniform vec4 uFragToLocal;
// local to the backdrop's uv and to the frost's uv: uv = local * xy + zw
uniform vec4 uLocalToBackdrop;
uniform vec4 uLocalToFrost;
uniform vec4 uLocalToLowFrost;
// local CSS px per output pixel, the width of the anti-aliasing ramp
uniform float uPixel;

uniform sampler2D uBackdrop;
#ifdef GLASS_PROGRESSIVE
// xy: direction, z: peak Gaussian sigma (CSS px), w: inverse averaging gamma.
uniform vec4 uProgressiveParams;
// Coast: y is how far before its strong end the curve is complete, in CSS px.
// Coast: z is 1 for one strength all over, see `progressivePlain`.
uniform vec3 uProgressiveCurve;
// Coast: x is how deep a sliver at the strong end is, in CSS px, y how much of that there is, z how far it is on its way from there to the whole.
uniform vec3 uProgressiveSliver;
uniform vec4 uProgressiveFalloff;
uniform sampler2D uProgressive0;
uniform vec4 uLocalToProgressive0;
uniform sampler2D uProgressive1;
uniform vec4 uLocalToProgressive1;
uniform sampler2D uProgressive2;
uniform vec4 uLocalToProgressive2;
uniform sampler2D uProgressive3;
uniform vec4 uLocalToProgressive3;
uniform sampler2D uProgressive4;
uniform vec4 uLocalToProgressive4;
uniform sampler2D uProgressive5;
uniform vec4 uLocalToProgressive5;
#endif

uniform sampler2D uFrost;
uniform int uFrosted;
uniform sampler2D uLowFrost;
uniform int uLowFrosted;
uniform sampler2D uReflectionFrost;
uniform int uReflectionFrosted;
uniform vec4 uLocalToReflectionFrost;
uniform float uInvReflectionGamma;
// 1 / the gamma the frost was averaged in
uniform float uInvFrostGamma;

uniform sampler2D uLabels;
uniform int uLabeled; // 0 none, 1 native colors, 2 moving selection accent, -1 selection without labels
uniform vec4 uSelectionColor;
// Coast: how many colours the bar's words have, and each with where it ends in the texture.
uniform int uInks;
uniform vec4 uInk[8];
uniform vec4 uLabelMap;

const int MAX_SHAPES = 12;
uniform int uBodyEnd;
#if defined(GLASS_MULTI) || defined(GLASS_EXTENDED)
// Dominant body index and the inset past every merge and corner (GlassPass.setBodyBounds).
uniform vec2 uInterior;
uniform vec4 uBodyBounds;
#endif
uniform int uLensEnd;
uniform int uLensKind; // 0 other lens, 1 slider, 2 switch, 3 tab
uniform float uLensExpansion;
uniform vec2 uLensGive; // Coast: how far the lens is stretched, which the words in it are too
uniform int uPillEnd;
// center, half size
uniform vec4 uBox[MAX_SHAPES];
// clockwise from the top left
uniform vec4 uRadii[MAX_SHAPES];
// precomputed axis split coordinates per shape: (splitLeft, splitRight, splitTop, splitBottom)
uniform vec4 uSplits[MAX_SHAPES];
// lift, magnify, alpha, merge radius with the shapes before it in its group
uniform vec4 uShape[MAX_SHAPES];
// straight RGBA, alpha 0 for none
uniform vec4 uShapeTint[MAX_SHAPES];
uniform float uShapeLight[MAX_SHAPES];
// 0 for circular corners, 1 for continuous ones
uniform float uSmoothing[MAX_SHAPES];

// 1 for dark glass, then the rim's bend: depth it runs (CSS px), inward pull at the edge as a
// share of the corner radius, and the falloff's power
uniform vec4 uOptics;
uniform float uRimProfile;
// x: frost coverage (-1 = uniform), y: texture strength, z: texture follows coverage, w: texture style.
uniform vec4 uFrostSurface;
uniform float uTextureScale;
// The rim's red/blue split, the dimming layer between the backdrop and the glass (0..1, clear
// glass over bright content), and the shadow's alpha
uniform vec3 uParams;
// The face's tone on luma: lift, gain, curve, saturation
uniform vec4 uFace;
// Lighting: specular rims, sheen, hairline on the flanks, hairline kept at top and bottom
uniform vec4 uLighting;
uniform vec4 uReflectionTop;
uniform vec4 uReflectionBottom;
uniform vec4 uReflectionLeft;
uniform vec4 uReflectionRight;
uniform float uReflectionMaxDepth;
// Frosted glass's sharp share: in the middle, and added towards the rim
uniform vec2 uSharp;
// The light: its axis on screen (y down) and the strength of specular glass's highlight (0: none)
uniform vec2 uLight;
uniform vec4 uTint;
// Coast: 1 lays the tint on as a page does, with none of the light behind it.
uniform float uTintFlat;
// x, y, sigma, spread
uniform vec4 uShadow;
// 1: the shadow has a canvas of its own under this one (see `SurfaceFrame.cast`). The glass is drawn
// without it, and the shadow without the glass.
uniform float uCast;
uniform float uOpacity;

struct Field {
  float d;
  vec2 n;
  vec2 c;
  vec2 h;
  // the corner radius where the point is
  float r;
  float alpha;
  float lift;
  float magnify;
  float light;
  vec4 tint;
};

#include "corners.glsl"

Corner shapeCorner(int i, vec2 p) {
  return cornerOf(p, uBox[i], uRadii[i], uSplits[i], uSmoothing[i]);
}

// The same distance as cornerDistance, without the normal.
float shapeDistanceOnly(int i, vec2 p) {
  Corner c = shapeCorner(i, p);
  float d = c.edge;
  if (inCurve(c)) {
    if (circular(c)) {
      d = max(c.span - c.r, c.edge);
    } else {
      vec2 curve = curveAt(c);
      d = max((c.span - curve.x) * inversesqrt(1.0 + curve.y * curve.y), c.edge);
    }
  }
  return d;
}

Field shapeField(int i, vec2 p) {
  Corner c = shapeCorner(i, p);
  Field f;
  f.d = cornerDistance(c, uOptics.y, f.n);
  f.r = c.quadrant;
  f.c = uBox[i].xy;
  f.h = uBox[i].zw;
  f.lift = uShape[i].x;
  f.magnify = uShape[i].y;
  f.alpha = uShape[i].z;
  f.light = uShapeLight[i];
  f.tint = uShapeTint[i];
  return f;
}

#if defined(GLASS_MULTI) || defined(GLASS_EXTENDED)
// Polynomial smooth-min. Every attribute blends with the same share, so the refraction of
// the melted shape stays continuous where two shapes meet.
float shareOf(float a, float b, float k) {
  return k > 1e-3 ? clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0) : (a <= b ? 1.0 : 0.0);
}

// A group is never empty (to > from). Keeping a single shapeField call site avoids duplicating
// the corner SDF twice in HLSL/FXC, which halves shader compile time.
Field groupField(int from, int to, vec2 p) {
  Field a;
  a.d = 1e6;
  a.n = vec2(0.0, -1.0);
  a.c = vec2(0.0);
  a.h = vec2(1.0);
  a.r = 0.0;
  a.alpha = 0.0;
  a.lift = 0.0;
  a.magnify = 1.0;
  a.light = 0.0;
  a.tint = vec4(0.0);
  for (int i = from; i < to; i += 1) {
    Field b = shapeField(i, p);
    if (i == from) {
      a = b;
    } else {
      float k = uShape[i].w;
      float s = shareOf(a.d, b.d, k);
      a.d = mix(b.d, a.d, s) - k * s * (1.0 - s);
      a.n = mix(b.n, a.n, s);
      a.c = mix(b.c, a.c, s);
      a.h = mix(b.h, a.h, s);
      a.r = mix(b.r, a.r, s);
      a.alpha = mix(b.alpha, a.alpha, s);
      a.lift = mix(b.lift, a.lift, s);
      a.magnify = mix(b.magnify, a.magnify, s);
      a.light = mix(b.light, a.light, s);
      a.tint = mix(b.tint, a.tint, s);
    }
  }
  float length2 = dot(a.n, a.n);
  a.n = length2 > 1e-8 ? a.n * inversesqrt(length2) : vec2(0.0, -1.0);
  return a;
}

float groupDistance(int from, int to, vec2 p) {
  float a = 1e6;
  for (int i = from; i < to; i += 1) {
    float b = shapeDistanceOnly(i, p);
    if (i == from) {
      a = b;
    } else {
      float k = uShape[i].w;
      float s = shareOf(a, b, k);
      a = mix(b, a, s) - k * s * (1.0 - s);
    }
  }
  return a;
}
#endif

#include "lighting.glsl"

#if !defined(GLASS_SLIDER) && !defined(GLASS_SWITCH)
// The frost as stored, in its averaging gamma.
vec3 frostAt(vec2 local) {
  return textureLod(uFrost, local * uLocalToFrost.xy + uLocalToFrost.zw, 0.0).rgb;
}

vec3 lowFrostAt(vec2 local) {
  return textureLod(uLowFrost, local * uLocalToLowFrost.xy + uLocalToLowFrost.zw, 0.0).rgb;
}

#ifdef GLASS_PROGRESSIVE
// Match PROGRESSIVE_SIGMAS in frost.ts. Interpolate neighbouring Gaussian levels
// in variance space so the local kernel retains the target second moment.
// This is not an opacity ramp between an unblurred and maximally blurred copy.
const float progressSigma[7] = float[7](0.0, 1.5, 3.5, 7.0, 14.0, 24.0, 32.0);
vec3 progressiveTap(int level, vec2 local) {
  vec3 color;
  if (level == 0) color = pow(sharpAt(local), vec3(1.0 / uProgressiveParams.w));
  else if (level == 1) color = textureLod(uProgressive0, local * uLocalToProgressive0.xy + uLocalToProgressive0.zw, 0.0).rgb;
  else if (level == 2) color = textureLod(uProgressive1, local * uLocalToProgressive1.xy + uLocalToProgressive1.zw, 0.0).rgb;
  else if (level == 3) color = textureLod(uProgressive2, local * uLocalToProgressive2.xy + uLocalToProgressive2.zw, 0.0).rgb;
  else if (level == 4) color = textureLod(uProgressive3, local * uLocalToProgressive3.xy + uLocalToProgressive3.zw, 0.0).rgb;
  else if (level == 5) color = textureLod(uProgressive4, local * uLocalToProgressive4.xy + uLocalToProgressive4.zw, 0.0).rgb;
  else color = textureLod(uProgressive5, local * uLocalToProgressive5.xy + uLocalToProgressive5.zw, 0.0).rgb;
  return color;
}

// Coast: `depth` is how much of the way the curve takes, up to its strong end. 0 is all of it.
float progressivePosition(vec2 local, vec2 halfSize, float depth) {
  vec2 axis = uProgressiveParams.xy;
  float extent = max(dot(abs(axis), halfSize), 1.0);
  float way = max(2.0 * extent - uProgressiveCurve.y, 1.0);
  float over = depth > 0.0 ? depth : way;
  return clamp((dot(local, axis) + extent - way + over) / over, 0.0, 1.0);
}

// Coast: the opacity left by the falloff towards each side (left, top, right, bottom), on the curve of the blur.
float progressiveFalloffAt(vec2 local, vec2 halfSize) {
  float depth = 2.0 * max(dot(abs(uProgressiveParams.xy), halfSize), 1.0);
  vec4 from = vec4(local + halfSize, halfSize - local);
  vec4 sides = mix(vec4(1.0), clamp(from / max(uProgressiveFalloff * depth, 1.0), 0.0, 1.0), step(1e-4, uProgressiveFalloff));
  sides = smoothstep(0.0, 1.0, sides / mix(vec4(exp2(2.0 * uProgressiveCurve.x)), vec4(1.0), sides));
  return sides.x * sides.y * sides.z * sides.w;
}

float progressiveRampAt(float t) {
  // Move the midpoint without moving the endpoints. The smoothstep keeps
  // both ends flat regardless of the bias of the monotonic remapping.
  float gain = exp2(2.0 * uProgressiveCurve.x);
  float ramp = t / mix(gain, 1.0, t);
  return smoothstep(0.0, 1.0, ramp);
}

// How much of the blur's strength there is at a place, 0 to 1.
float progressiveShareAt(vec2 local, vec2 halfSize) {
  float ramp = progressiveRampAt(progressivePosition(local, halfSize, 0.0));
  if (uProgressiveSliver.x > 0.0)
    ramp = mix(uProgressiveSliver.y * progressiveRampAt(progressivePosition(local, halfSize, uProgressiveSliver.x)), ramp, uProgressiveSliver.z);
  return ramp;
}

// Coast: the most of it there is anywhere. All of it, or as much as a sliver has by now.
float progressiveMost() {
  return uProgressiveSliver.x > 0.0 ? mix(uProgressiveSliver.y, 1.0, uProgressiveSliver.z) : 1.0;
}

float progressiveSigmaAt(vec2 local, vec2 halfSize) {
  // Coast: one strength all over, and `groundAt` lets its opacity follow the curve.
  if (uProgressiveCurve.z > 0.5) return uProgressiveParams.z * progressiveMost();
  return uProgressiveParams.z * progressiveShareAt(local, halfSize);
}

vec3 progressiveAt(vec2 local, float sigma) {
  int next = sigma <= 1.5 ? 1 : sigma <= 3.5 ? 2 : sigma <= 7.0 ? 3 : sigma <= 14.0 ? 4 : sigma <= 24.0 ? 5 : 6;
  float variance = sigma * sigma;
  float lo = progressSigma[next - 1] * progressSigma[next - 1];
  float hi = progressSigma[next] * progressSigma[next];
  float weight = clamp((variance - lo) / (hi - lo), 0.0, 1.0);

  // Round the slope change where two interpolation segments meet. Away from a
  // join this still costs two taps; at a join use three nonnegative weights
  // that preserve the target variance without ringing around hard edges.
  int knot = weight < 0.5 ? next - 1 : next;
  if (knot > 0 && knot < 6) {
    float center = progressSigma[knot] * progressSigma[knot];
    float before = progressSigma[knot - 1] * progressSigma[knot - 1];
    float after = progressSigma[knot + 1] * progressSigma[knot + 1];
    float maximum = uProgressiveParams.z * uProgressiveParams.z;
    // The following texture is only bound if the requested ramp passes this knot.
    float span = min(0.25 * min(center - before, after - center), maximum - center);
    float x = variance - center;
    if (span > 0.0 && abs(x) < span) {
      float right = (x + span) * (x + span) / (4.0 * span);
      float lower = (right - x) / (center - before);
      float upper = right / (after - center);
      vec3 rounded = lower * progressiveTap(knot - 1, local)
        + (1.0 - lower - upper) * progressiveTap(knot, local)
        + upper * progressiveTap(knot + 1, local);
      return pow(rounded, vec3(uProgressiveParams.w));
    }
  }

  vec3 value = weight >= 1.0 ? progressiveTap(next, local) : progressiveTap(next - 1, local);
  if (weight > 0.0 && weight < 1.0) value = mix(value, progressiveTap(next, local), weight);
  return pow(value, vec3(uProgressiveParams.w));
}

#endif

vec3 behindAt(vec2 local) {
  vec3 seen;
  if (uFrosted == 1) seen = pow(frostAt(local), vec3(uInvFrostGamma));
  else seen = sharpAt(local);
  return seen;
}

// The face's tone: a milky lift of the darks and a gain on luma, then saturation around the
// toned luma. Clear glass is the identity.
vec3 face(vec3 seen) {
  if (all(equal(uFace, vec4(0.0, 1.0, 0.0, 1.0)))) return seen;
  float l = dot(seen, LUMA);
  float tl = uFace.x + l * (uFace.y - uFace.z * l);
  // Recover subtle colors lost to frost, easing off on vivid pixels before channels clip.
  float chroma = max(max(seen.r, seen.g), seen.b) - min(min(seen.r, seen.g), seen.b);
  float chromaCompression = uFace.x > 0.0 ? 1.0 - 0.38 * smoothstep(0.12, 0.72, chroma) : 1.0;
  float saturation = uFace.w * chromaCompression;
  return clamp(vec3(tl) + (seen - vec3(l)) * saturation, 0.0, 1.0);
}

// Colored glass keeps some of the light and dark of what is behind it.
vec3 tinted(vec3 seen, vec4 tint) {
  float l = dot(seen, LUMA);
  return mix(seen, clamp(tint.rgb * mix(0.75 + 0.5 * l, 1.0, uTintFlat), 0.0, 1.0), tint.a);
}
#endif

// Circular cross section shared by the glass material and displacement maps.
float lensProfile(float within, float band) {
  float t = clamp(within / max(band, 1e-4), 0.0, 1.0);
  return 1.0 - sqrt(t * (2.0 - t));
}

// MaterialView applies the inner refraction to the already warped backdrop.
// A normal displacement advances the depth seen by the next map.
vec2 thumbRefraction(vec2 normal, float within, float size, float lift, bool toggle) {
  float inner = min(60.0, 0.3 * size) * lift * lensProfile(within, min(20.0, 0.18 * size) * lift);
  float below = toggle ? (50.0 - 41.0 * uLensExpansion) * lensProfile(within + inner, 36.0) : 0.0;
  return normal * (below * lift - inner);
}

// How far the rim pulls a point inward, at `within` px inside an edge of corner radius `radius`.
float rimPull(float within, float radius) {
  float band = clamp(uOptics.y, 1.0, radius);
  float depth = clamp(within / band, 0.0, 1.0);
  if (uOptics.w == 0.0) {
    float stock = lensProfile(within, band);
    if (uRimProfile != 0.0 && stock > 0.0) {
      // Lift the middle of the roll gently; leave its first and last samples fixed.
      float alternative = uRimProfile < 0.0
        ? stock + 0.65 * stock * (1.0 - stock)
        : pow(stock, 2.4);
      stock = mix(stock, alternative, abs(uRimProfile));
    }
    return radius * uOptics.z * stock;
  }
  // Past the band the pull is pow(0, falloff) = 0 (falloff >= 0.5): the whole interior.
  return depth < 1.0 ? radius * uOptics.z * pow(1.0 - depth, uOptics.w) : 0.0;
}

#if !defined(GLASS_SLIDER) && !defined(GLASS_SWITCH)
bool selectionBar() {
  return uLabeled == 2 || uLabeled == -1;
}

// The press lights the whole tab bar, while tabLift follows the lens alone.
// Keep fine strokes visible as they pass from the track into the lens.
float sharpShare(float rim, float light, float tabLift) {
  float detail = 0.08 * tabLift;
  if (selectionBar()) detail = max(detail, light * (0.10 + 0.02 * tabLift));
  return clamp(uSharp.x + uSharp.y * rim, detail, 1.0);
}

float pressLight(float light, float tabLift) {
  float dark = selectionBar() ? mix(0.14, 0.22, tabLift) : 0.18;
  return light * (uOptics.x > 0.5 ? dark : 0.3);
}

// Gather incident color along the outward normal, independent of the specular
// light axis. Regular glass already has a low-pass view of the scene. Average
// in its stored gamma and decode once. On clear glass spread the taps across
// a narrow fan so individual strokes have less influence.
vec3 ambientFrostAt(vec2 local) {
  if (uReflectionFrosted == 1) {
    return textureLod(uReflectionFrost, local * uLocalToReflectionFrost.xy + uLocalToReflectionFrost.zw, 0.0).rgb;
  }
  return frostAt(local);
}

vec3 ambientRim(vec3 lit, vec2 p, Field f, float baseDepth) {
  // Full control on flat edges; squared normal weights blend smoothly around corners.
  vec4 vertical = f.n.y < 0.0 ? uReflectionTop : uReflectionBottom;
  vec4 horizontal = f.n.x < 0.0 ? uReflectionLeft : uReflectionRight;
  vec4 settings = mix(horizontal, vertical, f.n.y * f.n.y);
  vec2 edge = p - f.d * f.n;
  float within = max(-f.d, 0.0);
  float band = BEVEL * settings.z;
  float depth = min(baseDepth * settings.w, 0.6 * min(f.h.x, f.h.y));
  float bevel = rimCoverage(-f.d, band) / max(coverage(f.d), 1e-4);
  float wash = depth > 0.0 ? max(0.0, 1.0 - within / depth) : 0.0;
  vec2 offset = (edge - f.c) / max(f.h, vec2(1.0));
  float lateral = dot(offset, vec2(-f.n.y, f.n.x));
  float glint = 1.0 - smoothstep(0.0, 0.75, abs(lateral));
  float weight = dot(vec2((0.66 + 0.20 * glint) * bevel, 0.30 * wash * wash), settings.xy);
  if (weight <= 0.0) return lit;
  vec2 ray = f.n * REFLECTION_REACH;
  vec3 nearby;
  bool filtered = uReflectionFrosted == 1 || uFrosted == 1;
  float invGamma = uReflectionFrosted == 1 ? uInvReflectionGamma : uInvFrostGamma;
  if (filtered) {
    // The far tap counts in full: a glow a finger's width away still lights the rim.
    vec3 far = ambientFrostAt(edge + ray);
    nearby = max(0.42 * ambientFrostAt(edge + ray * 0.33) + 0.34 * ambientFrostAt(edge + ray * 0.66) + 0.24 * far, 0.62 * far);
    nearby = pow(nearby, vec3(invGamma));
  } else {
    vec2 side = vec2(-ray.y, ray.x) * 0.10;
    nearby = 0.24 * sharpAt(edge + ray * 0.24 - side)
           + 0.22 * sharpAt(edge + ray * 0.40 + side)
           + 0.20 * sharpAt(edge + ray * 0.57)
           + 0.18 * sharpAt(edge + ray * 0.76 - side)
           + 0.16 * sharpAt(edge + ray * 0.98 + side);
  }
  // Only brighter, chromatic surroundings spill onto the face. Suppress
  // neutral text and stop a uniform wallpaper lighting itself twice.
  vec3 local = uReflectionFrosted == 1 ? pow(ambientFrostAt(edge), vec3(invGamma)) : behindAt(edge);
  float chroma = max(nearby.r, max(nearby.g, nearby.b)) - min(nearby.r, min(nearby.g, nearby.b));
  vec3 delta = max(nearby - local, vec3(0.0));
  float peak = max(delta.r, max(delta.g, delta.b));
  // Lift dim colors without changing their hue. Clear glass has no low-pass
  // texture to smooth small bright details, so keep its response gentler.
  float gain = filtered ? inversesqrt(0.05 + peak) : 0.55;
  vec3 spill = delta * (gain * smoothstep(0.008, 0.075, chroma));
  return lit + (1.0 - lit) * spill * weight;
}

float surfaceHash(vec2 p) {
  vec3 v = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}

float surfaceNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(surfaceHash(i), surfaceHash(i + vec2(1, 0)), f.x),
             mix(surfaceHash(i + vec2(0, 1)), surfaceHash(i + vec2(1)), f.x), f.y);
}

float cloudDensity(vec2 local, float veil) {
  return mix(veil, surfaceNoise(local / 15.0 + vec2(13.1, 3.4)), 0.30);
}

float frostCoverage(vec2 local, float within, vec2 halfSize) {
  float progress = uFrostSurface.x;
  if (progress >= 1.0) return 1.0;
  if (progress <= 0.0) return 0.0;

  float depth = clamp(within / max(min(halfSize.x, halfSize.y), 1.0), 0.0, 1.0);
  // First finish the irregular edge veil. Only then does the centre begin to fill.
  float veil = surfaceNoise(local / 34.0 + vec2(4.3, 8.1));
  float cloud = cloudDensity(local, veil);
  const float edgePhaseEnd = 0.23;
  float edgePhase = smoothstep(0.0, edgePhaseEnd, progress);
  float edgeWidth = (0.24 + 0.30 * progress) * mix(0.76, 1.20, cloud);
  float edge = 1.0 - smoothstep(0.012, edgeWidth, depth);
  float edgeCover = 0.65 * edgePhase * edge * mix(0.85, 1.0, cloud);

  float middle = clamp((progress - edgePhaseEnd) / (1.0 - edgePhaseEnd), 0.0, 1.0);
  float arrival = clamp(0.39 * depth + 0.67 * smoothstep(0.17, 0.83, cloud), 0.0, 1.0);
  const float feather = 0.24;
  float reach = mix(-feather, 1.0 + feather, middle);
  float cover = 1.0 - smoothstep(reach - feather, reach + feather, arrival);
  // A faint precursor uses the same cloud field instead of laying a uniform white band.
  float mist = 0.105 * smoothstep(0.0, 0.24, middle) * mix(0.23, 1.0, cloud);
  return 1.0 - (1.0 - edgeCover) * (1.0 - mist) * (1.0 - cover);
}

vec2 glassTextureOffset(vec2 local, float style) {
  if (style < 1.5) {
    // Satin scatters fine detail in many small directions.
    return 5.2 * (vec2(surfaceNoise(local / 3.4 + vec2(19.4, 7.3)),
                       surfaceNoise(local / 3.4 + vec2(7.8, 20.5))) - 0.5);
  }
  if (style < 2.5) {
    // Cylindrical vertical flutes. A second harmonic carves a narrower edge into each rib.
    float phase = 6.2831853 * local.x / 13.0;
    return vec2(7.8 * sin(phase) + 1.7 * sin(2.0 * phase), 0.0);
  }
  if (style < 3.5) {
    // Jittered, rounded dimples. The footprint vanishes before its cell boundary.
    vec2 uv = local / 22.0;
    vec2 cell = floor(uv);
    vec2 center = 0.5 + 0.19 * (vec2(surfaceHash(cell + vec2(10.0, 9.0)),
                                    surfaceHash(cell + vec2(21.0, 5.0))) - 0.5);
    vec2 d = fract(uv) - center;
    d.y *= 1.12;
    float radius = mix(0.28, 0.40, surfaceHash(cell));
    float m = 1.0 - smoothstep(0.0, radius, length(d));
    vec2 underlay = vec2(surfaceNoise(local / 12.0 + vec2(6.0, 3.1)),
                         surfaceNoise(local / 12.0 + vec2(3.0, 17.1))) - 0.5;
    return d * (100.0 * m * m) + 3.6 * underlay;
  }
  if (style < 4.5) {
    // Broad waves flow through one another along different axes, like rolled water glass.
    vec2 warped = local + 7.0 * vec2(sin(local.y / 39.0), sin(local.x / 47.0));
    float a = dot(warped, vec2(0.091, 0.065));
    float b = dot(warped, vec2(-0.052, 0.102)) + 0.8;
    return 7.5 * sin(a) * vec2(0.81, 0.58) + 6.0 * sin(b) * vec2(-0.45, 0.89);
  }
  if (style < 5.5) {
    // Two perpendicular reeded faces form a regular grid of little optical pillows.
    vec2 phase = 6.2831853 * local / vec2(15.0, 19.0);
    return vec2(6.8, 6.0) * sin(phase) + 1.35 * sin(2.0 * phase);
  }
  if (style < 6.5) {
    // Sparse, trapped seeds act like tiny lenses. Most of the glass between seeds is clear.
    vec2 uv = local / 17.0;
    vec2 cell = floor(uv);
    float seed = surfaceHash(cell + vec2(45.1, 8.9));
    vec2 center = 0.5 + 0.38 * (vec2(surfaceHash(cell + vec2(11.2, 13.0)),
                                    surfaceHash(cell + vec2(31.0, 24.2))) - 0.5);
    vec2 d = fract(uv) - center;
    d.y *= mix(0.86, 1.62, seed);
    float r = mix(0.14, 0.29, seed);
    float bump = 1.0 - smoothstep(0.0, r, length(d));
    return step(0.36, seed) * (200.0 * bump * bump) * d;
  }
  if (style < 7.5) {
    // Broken vertical rivulets start and stop independently.
    float x = local.x / 19.0;
    float column = floor(x);
    float seed = surfaceHash(vec2(column, 1.8));
    float xline = fract(x) - 0.5 - 0.25 * (seed - 0.5)
                - 0.12 * sin(local.y / 32.0 + 9.0 * seed);
    float y = local.y / mix(55.0, 112.0, seed) + 7.0 * seed;
    float taper = smoothstep(0.04, 0.25, fract(y)) * (1.0 - smoothstep(0.66, 0.97, fract(y)));
    float rib = 1.0 - smoothstep(0.02, 0.27, abs(xline));
    return vec2(83.0 * xline, 1.6 * sin(y * 6.2831853)) * taper * rib * rib;
  }
  if (style < 8.5) {
    // Alternating diagonal facets displace the artwork in planar steps with soft joins.
    vec2 grid = vec2(dot(local, vec2(0.73, 0.68)), dot(local, vec2(-0.68, 0.73)));
    vec2 facet = 2.0 * smoothstep(vec2(-0.20), vec2(0.20), sin(grid / vec2(4.6, 5.6))) - 1.0;
    return 6.8 * facet.x * vec2(0.73, 0.68) + 3.8 * facet.y * vec2(-0.68, 0.73);
  }
  if (style < 9.5) {
    // Glue-chip: static, asymmetric fronds formed from short, angled facets.
    vec2 uv = local / 41.0;
    vec2 cell = floor(uv);
    float seed = surfaceHash(cell + vec2(21.3, 5.1));
    float turn = 2.3 * seed - 1.1;
    vec2 grain = vec2(cos(turn), sin(turn));
    vec2 tangent = vec2(-grain.y, grain.x);
    vec2 q = (fract(uv) - vec2(0.47, 0.52)) * 41.0;
    float along = dot(q, grain);
    float across = dot(q, tangent) + 1.7 * sin(along * 0.16 + seed);
    float tine = sin((along - 0.83 * abs(across)) * (0.73 + 0.38 * seed));
    float chip = 2.0 * smoothstep(-0.40, 0.40, tine) - 1.0;
    float taper = (1.0 - smoothstep(1.0, 11.0, abs(across))) *
                  (1.0 - smoothstep(9.0, 18.0, abs(along)));
    vec2 cellEdge = 0.5 - abs(fract(uv) - 0.5);
    taper *= smoothstep(0.0, 0.13, min(cellEdge.x, cellEdge.y));
    return chip * taper * (5.8 * grain + 2.9 * sign(across) * tangent);
  }
  if (style < 10.5) {
    // Linen: fine warp and weft alternately rise then disappear under each other.
    vec2 uv = local / vec2(5.6, 6.6);
    uv += 0.10 * vec2(surfaceNoise(local / 23.0), surfaceNoise(local / 24.0 + 18.0));
    vec2 phase = 6.2831853 * uv;
    vec2 strand = sin(phase);
    float weave = cos(phase.x * 0.5) * cos(phase.y * 0.5);
    return strand * vec2(1.95 + 0.95 * weave, 1.72 - 0.88 * weave) +
           0.43 * sin(phase * 2.0);
  }
  // Cast glass: a few broad irregular optical planes meet at softened seams.
  vec2 uv = local / 51.0;
  vec2 cell = floor(uv);
  vec2 f = fract(uv);
  vec2 first = cell, second = cell;
  float d1 = 4.0, d2 = 4.0;
  for (int j = -1; j <= 1; ++j) {
    for (int i = -1; i <= 1; ++i) {
      vec2 tile = vec2(float(i), float(j));
      vec2 seed = cell + tile;
      vec2 pivot = 0.22 + 0.56 * vec2(surfaceHash(seed + vec2(9.7, 12.3)),
                                      surfaceHash(seed + vec2(20.2, 3.4)));
      vec2 delta = tile + pivot - f;
      float d = dot(delta, delta);
      if (d < d1) { d2 = d1; second = first; d1 = d; first = seed; }
      else if (d < d2) { d2 = d; second = seed; }
    }
  }
  vec2 slopeA = vec2(surfaceHash(first + vec2(7.1, 22.0)), surfaceHash(first + vec2(30.0, 1.1))) - 0.5;
  vec2 slopeB = vec2(surfaceHash(second + vec2(7.1, 22.0)), surfaceHash(second + vec2(30.0, 1.1))) - 0.5;
  float seam = 0.5 + 0.5 * smoothstep(0.0, 0.19, d2 - d1);
  return 18.5 * mix(slopeB, slopeA, seam);
}

vec3 bodyColor(vec2 p, Field f, float tabLift) {
  float within = max(-f.d, 0.0);
  float halfMin = min(f.h.x, f.h.y);
  float radius = max(uOptics.w == 0.0 ? halfMin : min(f.r, halfMin), 1.0);
  float pull = rimPull(within, radius);
  float spread = uParams.x * pull / max(radius * uOptics.z, 1e-3);
  vec2 shift = -f.n * pull;
  vec2 at = f.c + (p - f.c) / max(f.magnify, 1e-3);
  vec2 surfaceLocal = p - f.c;
  bool textureActive = uFrostSurface.y > 0.0 && uFrostSurface.w > 0.5;
  bool follows = textureActive && uFrostSurface.z > 0.5;
  float cover = uFrostSurface.x >= 0.0 && (uFrosted == 1 || follows)
    ? frostCoverage(surfaceLocal, within, f.h) : 1.0;
  float frosted = uFrosted == 1 ? cover : 0.0;
  float textureStrength = uFrostSurface.y * (follows ? cover : 1.0);
  if (textureActive && textureStrength > 0.0) {
    float style = uFrostSurface.w;
    // Strong periodic refraction needs earlier filtering at fine pitches. At native and larger
    // sizes the same strength setting still uses the full displacement.
    bool sharpRibs = abs(style - 2.0) < 0.5 || abs(style - 5.0) < 0.5 || abs(style - 8.0) < 0.5;
    bool fineGrain = style < 1.5 || abs(style - 10.0) < 0.5;
    float fade = sharpRibs ? 2.75 : fineGrain ? 3.0 : 7.0;
    float quality = 1.0 - smoothstep(1.0, fade, uPixel / uTextureScale);
    vec2 textureLocal = surfaceLocal / uTextureScale;
    float amplitude = uFrostSurface.w < 1.5 ? mix(0.38, 1.0, frosted) : 1.0;
    at += glassTextureOffset(textureLocal, uFrostSurface.w) * (textureStrength * quality * amplitude);
    if (uFrostSurface.w < 1.5) {
      float satin = surfaceNoise(textureLocal / 5.0 + vec2(2.8, 30.1));
      frosted *= 1.0 - 0.21 * textureStrength * quality * smoothstep(0.3, 0.84, satin);
    }
  }
  vec2 green = at + shift;
  vec2 red = at + shift * (1.0 - spread);
  vec2 blue = at + shift * (1.0 + spread);
  vec3 seen;
#ifdef GLASS_PROGRESSIVE
  bool progressive = uProgressiveParams.z > 0.0;
  if (progressive) {
    float sigma = progressiveSigmaAt(surfaceLocal, f.h);
    seen = spread <= 1e-3 ? progressiveAt(green, sigma)
      : vec3(progressiveAt(red, sigma).r, progressiveAt(green, sigma).g, progressiveAt(blue, sigma).b);
  } else
#else
  const bool progressive = false;
#endif
  if (spread <= 1e-3) {
    seen = behindAt(green);
  } else if (uFrosted == 1) {
    seen = pow(vec3(frostAt(red).r, frostAt(green).g, frostAt(blue).b), vec3(uInvFrostGamma));
  } else {
    seen = vec3(sharpAt(red).r, sharpAt(green).g, sharpAt(blue).b);
  }
  if (!progressive && uFrosted == 1) {
    // Part of the sharp backdrop shows through the frost, most at the rim, so the bend reads.
    float rim = pull / max(radius * uOptics.z, 1e-3);
    float share = sharpShare(rim, f.light, tabLift);
    if (share > 1e-3) {
      vec3 sharp = spread > 1e-3
        ? vec3(sharpAt(red).r, sharpAt(green).g, sharpAt(blue).b)
        : sharpAt(green);
      seen = mix(seen, sharp, share);
    }
  }
  if (!progressive && uFrosted == 1 && frosted < 1.0) {
    vec3 low;
    if (uLowFrosted == 1) {
      // The same cached Gaussian blur used for the dense patches, at the lower endpoint.
      low = pow(spread > 1e-3
        ? vec3(lowFrostAt(red).r, lowFrostAt(green).g, lowFrostAt(blue).b)
        : lowFrostAt(green), vec3(uInvFrostGamma));
    } else {
      low = spread > 1e-3
        ? vec3(sharpAt(red).r, sharpAt(green).g, sharpAt(blue).b)
        : sharpAt(green);
    }
    seen = mix(low, seen, frosted);
  }
  seen = face(seen * (1.0 - uParams.y));
  // Regular glass samples both sides of the contour in its outermost point.
  if (!progressive && uOptics.w == 0.0 && uFace.x > 0.0 && within < 1.0) {
    float outer = max(16.0, halfMin * 0.5) * lensProfile(within, max(16.0, halfMin * 0.4));
    seen = mix(seen, behindAt(at + f.n * outer), 0.6 * (1.0 - within));
  }
  if (uTint.a > 0.0) seen = tinted(seen, uTint);
  if (f.tint.a > 0.0) seen = tinted(seen, f.tint);
  seen += (1.0 - seen) * pressLight(f.light, tabLift);
  vec3 lit = finish(seen, f.n, f.d);
  if (uReflectionMaxDepth > 0.0 && within < uReflectionMaxDepth + uPixel) {
    lit = ambientRim(lit, p, f, mix(5.0, 12.0, uReflectionFrosted == 1 ? 1.0 : frosted));
  }
  // The lens compresses the bar's hairline into a much smaller footprint.
  return mix(lit, seen, 0.22 * tabLift);
}

#if defined(GLASS_PILLS) || defined(GLASS_BAR) || defined(GLASS_EXTENDED)
vec4 pillsAt(vec2 p, out float selected) {
  selected = 0.0;
  vec4 sum = vec4(0.0);
#if defined(GLASS_PILLS) && !defined(GLASS_COMPACT_BAR)
  const int firstPill = 1;
#else
  int firstPill = uLensEnd;
#endif
  for (int i = firstPill; i < uPillEnd; i += 1) {
    // A pill has no shadow or hairline. Its distance is at least the distance
    // outside its box, so beyond the AA ramp it contributes neither ink nor selection.
    vec2 outside = abs(p - uBox[i].xy) - uBox[i].zw;
    if (max(outside.x, outside.y) > 0.8 * uPixel + 0.0625) continue;
    float mask = coverage(shapeDistanceOnly(i, p));
    float c = mask * uShape[i].z;
    if (c <= 0.0) continue;
    // A hover pill, when present, precedes the selection. Only the selection
    // changes the ink. Its mask remains solid during the glass handoff.
    if (i == uPillEnd - 1) selected = mask;
    vec4 tint = uShapeTint[i].a > 0.0 ? uShapeTint[i] : (uOptics.x > 0.5 ? vec4(1.0, 1.0, 1.0, 0.12) : vec4(0.0, 0.0, 0.0, 0.075));
    // The same ink whether the bar's labels are in the glass or on the page, which can change hands.
    if (selectionBar() && uShapeTint[i].a == 0.0 && uOptics.x > 0.5)
      tint = vec4(0.0, 0.0, 0.0, 0.34);
    // On light glass the pill is a touch lighter at the top, like a lit groove.
    float lift = uOptics.x > 0.5 ? 1.0 : 1.0 + 0.17 * clamp(-(p.y - uBox[i].y) / max(uBox[i].w, 1.0), -1.0, 1.0);
    vec4 ink = vec4(clamp(tint.rgb * lift, 0.0, 1.0) * tint.a, tint.a) * c;
    sum = ink + sum * (1.0 - ink.a);
  }
  return sum;
}
#endif

vec3 labelOver(vec3 body, vec2 uv, float selected) {
  vec4 label = textureLod(uLabels, uv, 0.0);
  if (uLabeled == 2) {
    vec3 ink = uSelectionColor.rgb;
    for (int i = 0; i < uInks; i++) {
      ink = uInk[i].rgb;
      if (uv.x < uInk[i].w) break;
    }
    if (uOptics.x > 0.5) ink = min(vec3(1.0), ink + 0.62 * max(body - 0.06, vec3(0.0)));
    // Coast: its alpha is how much of the ink a label has at rest. Chosen, it has all of it.
    float whole = min(1.0, label.a / max(uSelectionColor.a, 0.01));
    label = mix(label, vec4(ink * whole, whole), selected);
  }
  return label.rgb + body * (1.0 - label.a);
}

#if defined(GLASS_BAR) || defined(GLASS_EXTENDED) || defined(GLASS_COMPACT_BAR)
// The glass and the selected content each sample a different pair of
// nested displacement maps. The 36pt backdrop is fixed to the page.
vec2 tabRay(vec2 p, vec2 n, float within, float size, float lift, out float spread) {
  float curve = lensProfile(within, min(0.1 * size, 20.0) * lift);
  float inner = min(60.0, 0.15 * size) * lift * curve;
  float below = 9.0 * uLensExpansion * lensProfile(within + inner, 36.0);
  spread = 0.05 + (0.15 + 0.75 * uPixel) * curve;
  return p + n * (below * lift - inner);
}

vec2 tabContent(vec2 p, vec2 n, float within, float size, float lift, vec2 center, float magnify) {
  float material = 0.2 * size * lift * lensProfile(within, 0.16 * size);
  float content = 17.5 * lift * lensProfile(within + material, 11.2);
  return center + (p - n * (material + content) - center) / max(magnify * uLensGive, vec2(1e-3));
}

// Where the lens clears the track, the far edge catches a soft reflection
// opposite the light. Leave the track and the label out of this reflection.
vec3 lensBackdrop(vec2 p, vec2 n, float tabLift) {
  float light = 0.65 * uLighting.y * tabLift * max(-dot(n, uLight), 0.0);
  return mix(sharpAt(p), vec3(1.0), light);
}
#endif

float shadowAt(vec2 p) {
#if defined(GLASS_SINGLE) || defined(GLASS_PILLS) || defined(GLASS_BAR)
  float castDistance = shapeDistanceOnly(0, p - uShadow.xy) - uShadow.w;
#else
  float castDistance = groupDistance(0, uBodyEnd, p - uShadow.xy) - uShadow.w;
#endif
  return uShadow.z > 0.0 ? 1.0 - gaussianEdge(castDistance / uShadow.z) : coverage(castDistance);
}

// The alpha of the shadow as it lies under the glass, were it whole.
float castAt(vec2 p) {
  return uParams.z > 0.0 ? uParams.z * shadowAt(p) * uShape[0].z : 0.0;
}

// Deep, opaque interiors have no pull, lighting, hairline or shadow. Labels
// and pills are still composited by groundAt at the same local sample position.
vec3 interiorAt(int core, vec2 p, float tabLift) {
  vec2 at = uBox[core].xy + (p - uBox[core].xy) / max(uShape[core].y, 1e-3);
#ifdef GLASS_PROGRESSIVE
  bool progressive = uProgressiveParams.z > 0.0;
  vec3 body = progressive ? progressiveAt(at, progressiveSigmaAt(p - uBox[core].xy, uBox[core].zw)) : behindAt(at);
#else
  const bool progressive = false;
  vec3 body = behindAt(at);
#endif
  if (!progressive && uFrosted == 1) {
    float share = sharpShare(0.0, uShapeLight[core], tabLift);
    if (share > 1e-3) body = mix(body, sharpAt(at), share);
  }
  body = face(body * (1.0 - uParams.y));
  if (uTint.a > 0.0) body = tinted(body, uTint);
  if (uShapeTint[core].a > 0.0) body = tinted(body, uShapeTint[core]);
  body += (1.0 - body) * pressLight(uShapeLight[core], tabLift);
  return body;
}

vec4 groundAt(vec2 p, bool includeLabels, float spread, float tabLift) {
#if defined(GLASS_MULTI) || defined(GLASS_EXTENDED)
  if (uBodyEnd <= 0) return vec4(0.0);
#endif
  vec3 body = vec3(0.0);
  float cover = 0.0;
  float dark = 0.0;
  // A lone body's distance is never less than how far the point is outside its box.
  vec2 outBox = abs(p - uBox[0].xy) - uBox[0].zw;
#if defined(GLASS_SINGLE) || defined(GLASS_PILLS) || defined(GLASS_MULTI) || defined(GLASS_EXTENDED)
  float safeD = max(max(SHADE_DEPTH, uOptics.y), uReflectionMaxDepth + uPixel) + 0.0625;
  bool uniformFace = uFrostSurface.x < 0.0 && (uFrostSurface.y <= 0.0 || uFrostSurface.w < 0.5);
#if defined(GLASS_MULTI) || defined(GLASS_EXTENDED)
  // Past all corner radii both components of c.q are negative, so d = c.edge.
  // Leave the entire AA footprint clear, including the spread of a refracted ray.
  int core = int(uInterior.x);
  vec2 inBox = uBox[core].zw - abs(p - uBox[core].xy);
  float inset = max(uInterior.y, 0.8 * uPixel + spread) + 0.0625;
  if (uniformFace && uShape[core].z >= 1.0 && min(inBox.x, inBox.y) > max(safeD, inset)) {
    body = interiorAt(core, p, tabLift);
    cover = 1.0;
  }
#else
  vec2 inBox = -outBox;
  if (uniformFace && uShape[0].z >= 1.0 && min(inBox.x, inBox.y) > safeD) {
    float rMax = max(max(uRadii[0].x, uRadii[0].y), max(uRadii[0].z, uRadii[0].w));
    float reach = rMax * (1.0 + SQUIRCLE);
    if ((inBox.x > rMax && inBox.y > rMax) || inBox.x > reach || inBox.y > reach) {
      body = interiorAt(0, p, tabLift);
      cover = 1.0;
    }
  }
#endif
#endif
  if (cover <= 0.0) {
    Field f = Field(1e6, vec2(0.0, -1.0), vec2(0.0), vec2(1.0), 0.0, 0.0, 0.0, 1.0, 0.0, vec4(0.0));
    // Beyond the hairline and the refracted footprint only the shadow remains.
    float reach = HAIRLINE_WIDTH + 2.0 * uPixel + spread + 0.0625;
#if defined(GLASS_SINGLE) || defined(GLASS_PILLS) || defined(GLASS_BAR)
    bool outsideBody = max(outBox.x, outBox.y) > reach;
#else
    vec2 gap = max(uBodyBounds.xy - p, p - uBodyBounds.zw);
    bool outsideBody = uBodyBounds.x <= uBodyBounds.z && max(gap.x, gap.y) > reach;
#endif
    if (outsideBody) {
      f.alpha = uShape[0].z;
    } else {
#if defined(GLASS_SINGLE) || defined(GLASS_PILLS) || defined(GLASS_BAR)
      f = shapeField(0, p);
#else
      f = groupField(0, uBodyEnd, p);
#endif
      // A refracted ray covers a wider footprint on the underlying bar. Fade
      // its silhouette across that footprint to avoid a hard RGB contour.
      float footprint = 0.8 * uPixel + spread;
      cover = (1.0 - smoothstep(-footprint, footprint, f.d)) * f.alpha;
      dark = hairline(p, f.n, f.d) * f.alpha * (uPixel / (uPixel + spread));
      dark *= 1.0 - 0.8 * tabLift;
    }
    if (uParams.z > 0.0 && cover < 1.0) {
      float shade = shadowAt(p);
      // The shadow fills the remaining area outside both the face and the hairline.
      dark += (1.0 - cover - dark) * uParams.z * shade * f.alpha;
    }
    if (cover > 0.0) body = bodyColor(p, f, tabLift);
  }
  if (cover > 0.0) {
    float selected = 0.0;
#if defined(GLASS_PILLS) || defined(GLASS_BAR) || defined(GLASS_EXTENDED)
    vec4 pill = pillsAt(p, selected);
    body = pill.rgb + body * (1.0 - pill.a);
#ifdef GLASS_COMPACT_BAR
    selected = max(selected, lensSelection);
    // Coast: the lens's tint, under the words.
    if (lensSelection > 0.0) body = mix(body, uShapeTint[1].rgb, uShapeTint[1].a * lensSelection);
#endif
#endif
    if (includeLabels && uLabeled > 0) {
#ifdef GLASS_COMPACT_BAR
      vec2 labelAt = lensLabelAt;
#else
      vec2 labelAt = p;
#endif
      body = labelOver(body, labelAt * uLabelMap.xy + uLabelMap.zw, selected);
    }
  }
  vec4 result = vec4(body * cover, cover + dark);
#ifdef GLASS_PROGRESSIVE
  if (uProgressiveParams.z > 0.0) {
    // Premultiplied RGB and alpha fade together, leaving the real DOM visible
    // at the zero-blur edge. The fade follows the selected direction.
    float across = progressivePosition(p - uBox[0].xy, uBox[0].zw, 0.0);
    float there = smoothstep(0.012, 0.10, across);
    // Coast: a sliver is so narrow that a tenth of it is a line. It comes up over half of itself, about as many px as the whole takes.
    if (uProgressiveSliver.x > 0.0)
      there = mix(smoothstep(0.0, 0.5, progressivePosition(p - uBox[0].xy, uBox[0].zw, uProgressiveSliver.x)), there, uProgressiveSliver.z);
    // Coast: one strength all over comes in as its strength would have.
    if (uProgressiveCurve.z > 0.5) there = progressiveShareAt(p - uBox[0].xy, uBox[0].zw) / max(progressiveMost(), 1e-3);
    result *= there * progressiveFalloffAt(p - uBox[0].xy, uBox[0].zw);
  }
#endif
  return result;
}
#endif

#if defined(GLASS_SLIDER) || defined(GLASS_SWITCH)
vec4 composeThumb(vec2 p) {
#ifdef GLASS_SWITCH
  const bool toggle = true;
#else
  const bool toggle = false;
#endif
  Field f;
  f.d = 1e6;
  f.n = vec2(0.0, -1.0);
  f.c = vec2(0.0);
  f.h = vec2(1.0);
  f.r = 0.0;
  f.alpha = 0.0;
  f.lift = 0.0;
  f.magnify = 1.0;
  f.light = 0.0;
  f.tint = vec4(0.0);
  float cover = 0.0;
  float halfMin = 1.0;

  float lift = 0.0;
  float shade = 0.0;

  bool skipLoneResting = false;
  if (uShape[0].x <= 0.0) {
    vec2 outLens = abs(p - uBox[0].xy) - uBox[0].zw;
    skipLoneResting = max(outLens.x, outLens.y) > HAIRLINE_WIDTH + 2.0 * uPixel + 0.0625;
  }
  if (!skipLoneResting) {
    f = shapeField(0, p);
    // The hairline sits within the measured diameter.
    f.d += 0.5;
    cover = coverage(f.d) * f.alpha;
    halfMin = max(min(f.h.x, f.h.y), 1.0);
    lift = clamp(f.lift, 0.0, 1.0);
  }

  if (lift > 0.0 && cover < 1.0) {
    float sigma = mix(1.0, 3.0, lift);
    float drop = shapeDistanceOnly(0, p - vec2(0.0, 8.0));
    float width = 4.0;
    float ring = gaussianEdge((drop + width) / sigma) - gaussianEdge(drop / sigma);
    float strength = mix(0.15, 0.4, uOptics.x);
    shade = clamp(strength * lift * f.alpha * ring * (1.0 - cover), 0.0, 1.0);
    shade += thumbHairline(p, f.n, f.d) * f.alpha * (1.0 - shade);
  }

  vec4 result = vec4(0.0, 0.0, 0.0, shade);
  if (cover <= 0.0) return result;

  float within = max(-f.d, 0.0);
  float size = 2.0 * halfMin;
  vec3 seen = vec3(0.0);
  if (f.tint.a < 1.0) {
    vec2 shift = thumbRefraction(f.n, within, size, lift, toggle);
    vec2 image = f.c + (p - f.c) / max(f.magnify, 1e-3);
    vec2 at = image + shift;
    seen = sharpAt(at);
  }
  // A thumb's tint is its paint (a white knob at rest), so it covers rather than colors.
  if (f.tint.a > 0.0) seen = mix(seen, f.tint.rgb, f.tint.a);
  seen += (1.0 - seen) * f.light * (uOptics.x > 0.5 ? 0.18 : 0.3);
  seen = thumbFace(seen, f.n, within / halfMin, toggle);
  if (toggle && within < 1.2 + uPixel) {
    // Sample the local backdrop separately from the transmitted image. A
    // pixel-integrated bevel keeps the tint stable at fractional positions.
    float bevel = rimCoverage(-f.d, 1.2) / max(coverage(f.d), 1e-4);
    // Interpolate the light caught by the two shoulders along the flatter
    // edge. Follow the local color again as the rim turns around each end.
    float reach = max(0.28 * size * abs(f.n.y), uPixel);
    float x = p.x - f.c.x;
    float y = p.y - f.n.y * (0.135 * size);
    vec3 left = sharpAt(vec2(min(p.x, f.c.x - reach), y));
    vec3 right = sharpAt(vec2(max(p.x, f.c.x + reach), y));
    vec3 reflected = mix(left, right, smoothstep(-reach, reach, x));
    seen = mix(seen, reflected, bevel * abs(f.n.y) * lift);
  }
  seen = finishThumb(seen, f.n, f.d, toggle);
  return vec4(seen * cover, cover) + result * (1.0 - cover);
}
#endif

#if defined(GLASS_BAR) || defined(GLASS_EXTENDED)
// The label sits above the bar. Integrate overlapping wavelength bands along
// the refracted footprint, carrying each sample's coverage with its color.
vec3 lensLabels(vec3 body, vec2 at, vec2 spread) {
  vec2 uv = at * uLabelMap.xy + uLabelMap.zw;
  vec3 center = labelOver(body, uv, 1.0);
  if (dot(spread, spread) < 0.01 * uPixel * uPixel) return center;
  // Sample a finite aperture across the spectrum. Stagger the pairs so
  // strokes perpendicular to the dispersion soften at the rim too.
  vec2 stepUV = spread * uLabelMap.xy / 3.0;
  vec2 crossUV = vec2(-spread.y, spread.x) * uLabelMap.xy * 0.19;
  vec3 lo = labelOver(body, uv - stepUV - crossUV, 1.0);
  vec3 hi = labelOver(body, uv + stepUV + crossUV, 1.0);
  vec3 amber = labelOver(body, uv - 2.0 * stepUV + crossUV, 1.0);
  vec3 cyan = labelOver(body, uv + 2.0 * stepUV - crossUV, 1.0);
  vec3 red = labelOver(body, uv - 3.0 * stepUV, 1.0);
  vec3 blue = labelOver(body, uv + 3.0 * stepUV, 1.0);
  // Average light in approximate linear space. Each channel sums to one.
  vec3 energy = red * red * vec3(0.18, 0.0, 0.0) + amber * amber * vec3(0.36, 0.06, 0.0)
              + lo * lo * vec3(0.32, 0.25, 0.01) + center * center * vec3(0.13, 0.38, 0.09)
              + hi * hi * vec3(0.01, 0.25, 0.27) + cyan * cyan * vec3(0.0, 0.06, 0.39)
              + blue * blue * vec3(0.0, 0.0, 0.24);
  return sqrt(energy);
}

// Evaluates both the underlying ground and any lens above it using a single groundAt() call site
// so HLSL/FXC compiles one copy of groundAt instead of four, while skipping the unrefracted
// ground evaluation whenever a lens covers the pixel completely and skipping refracted ground
// taps whenever an opaque thumb tint covers them completely.
vec4 composeWithLens(vec2 p) {
#ifdef GLASS_BAR
  const bool hasLens = true;
  const bool thumb = false;
  const bool toggle = false;
#else
  bool hasLens = uLensEnd > uBodyEnd;
  bool thumb = uLensKind == 1 || uLensKind == 2;
  bool toggle = uLensKind == 2;
#endif
  bool tab = uLensKind == 3;
  Field f;
  f.d = 1e6;
  f.n = vec2(0.0, -1.0);
  f.c = vec2(0.0);
  f.h = vec2(1.0);
  f.r = 0.0;
  f.alpha = 0.0;
  f.lift = 0.0;
  f.magnify = 1.0;
  f.light = 0.0;
  f.tint = vec4(0.0);
  float cover = 0.0;
  float halfMin = 1.0;

  float lift = 0.0;
  float shade = 0.0;

  if (hasLens) {
    bool skipLoneResting = false;
#ifdef GLASS_BAR
    if (uShape[1].x <= 0.0) {
      vec2 outLens = abs(p - uBox[1].xy) - uBox[1].zw;
      skipLoneResting = max(outLens.x, outLens.y) > HAIRLINE_WIDTH + 2.0 * uPixel + 0.0625;
    }
#else
    if (uLensEnd - uBodyEnd == 1 && uShape[uBodyEnd].x <= 0.0) {
      vec2 outLens = abs(p - uBox[uBodyEnd].xy) - uBox[uBodyEnd].zw;
      skipLoneResting = max(outLens.x, outLens.y) > HAIRLINE_WIDTH + 2.0 * uPixel + 0.0625;
    }
#endif
    if (!skipLoneResting) {
#ifdef GLASS_BAR
      f = shapeField(1, p);
#else
      f = groupField(uBodyEnd, uLensEnd, p);
      // The hairline sits within the measured diameter.
      if (thumb) f.d += 0.5;
#endif
      cover = coverage(f.d) * f.alpha;
      halfMin = max(min(f.h.x, f.h.y), 1.0);
      lift = clamp(f.lift, 0.0, 1.0);
    }
  }

  // A lifted lens casts a soft ring of shadow just past its edge, and a hairline around it so
  // it floats clear of the bar on light and dark backdrops alike. At rest (no lift) or fully
  // covered, both weigh 0.
  if (hasLens && lift > 0.0 && cover < 1.0) {
    float sigma = mix(1.0, 3.0, lift);
    vec2 shadowPos = p - vec2(0.0, 8.0);
#ifdef GLASS_BAR
    float drop = shapeDistanceOnly(1, shadowPos);
#else
    float drop = groupDistance(uBodyEnd, uLensEnd, shadowPos);
#endif
    float width = 4.0;
    float ring = gaussianEdge((drop + width) / sigma) - gaussianEdge(drop / sigma);
    float strength = thumb ? mix(0.15, 0.4, uOptics.x) : 0.1;
    shade = clamp(strength * lift * f.alpha * ring * (1.0 - cover), 0.0, 1.0);
    // The dispersion pass adds its own outer lip after sampling this hairline.
    float line = thumb ? thumbHairline(p, f.n, f.d)
                       : min((tab ? 0.3 : 1.35) * lift * hairline(p, f.n, f.d), 0.6);
    shade += line * f.alpha * (1.0 - shade);
  }

  float within = 0.0;
  float size = 2.0 * halfMin;
  vec2 image = p;
  vec2 at = p;
  float split = 0.0;
  float barEdge = 0.0;
  vec2 labelSpread = vec2(0.0);
  vec2 splitAxis = f.n;
  int taps = 0;
  if (cover > 0.0) {
    within = max(-f.d, 0.0);
    if (f.tint.a < 1.0) {
      vec2 lensShift = vec2(0.0);
      float dispersion = 0.0;
      if (!thumb && !tab) {
        // The image rolls over at the curved ends, but the flat top and
        // bottom need a shallower bend to avoid reflecting the text twice.
        float turn = smoothstep(0.0, 0.65, abs(f.n.x));
        float band = mix(0.19, 0.27, turn);
        float shoulder = max(1.0 - within / (size * band), 0.0);
        float roll = shoulder * shoulder;
        // The outermost rays curve back toward the optical centre instead
        // of continuing in a straight line along the capsule normal.
        vec2 radial = (p - f.c) / max(length(p - f.c), 1.0);
        vec2 ray = mix(f.n, radial, 0.54 * roll);
        lensShift = -ray * size * mix(0.061, 0.134, turn) * roll;
        // Fan out along the arc as well as across it. A stroke running
        // straight into the edge still splits as it wraps around the lens.
        vec2 tangent = vec2(f.n.y, -f.n.x);
        vec2 axis = tangent * (1.0 - 2.0 * smoothstep(0.1, 0.68, abs(f.n.y))) + 0.55 * f.n;
        float spread = mix(0.022, 0.044, turn) * shoulder * (0.25 + 0.75 * shoulder);
        labelSpread = axis * (size * spread * lift);
        barEdge = 1.0 - smoothstep(0.0, 0.235 * size, within);
        splitAxis = mix(f.n, tangent + f.n * dot(f.n, uLight), lift);
        dispersion = size * barEdge * (0.004 + mix(0.022, 0.032, uOptics.x) * turn);
      }
      vec2 shift = thumb ? thumbRefraction(f.n, within, size, lift, toggle) : lensShift * lift;
      split = dispersion * lift;
      image = f.c + (p - f.c) / max(f.magnify, 1e-3);
      at = image + shift;
      taps = !tab && !thumb && abs(split) > 0.10 * uPixel ? 3 : 1;
    }
  }

  // At the shoulder the background passes around the lens while the nearer
  // label curls inward.
  vec2 groundPos = at;
  float groundSpread = 0.0;
  if (tab && taps > 0) {
    at = tabContent(p, f.n, within, size, lift, f.c, f.magnify);
    groundPos = tabRay(p, f.n, within, size, lift, groundSpread);
    groundSpread *= lift;
  } else if (!thumb && taps > 0) {
    float bend = barEdge * (0.055 - 0.061 * barEdge);
    groundPos = mix(at, mix(image, p, barEdge) + f.n * (bend * size), lift);
    groundSpread = barEdge * size * 0.039 * lift;
  }
  vec4 under = vec4(0.0);
  vec3 seen = vec3(0.0);
  int firstStep = cover < 1.0 ? -1 : 0;
  for (int ch = firstStep; ch < taps; ch += 1) {
    float fringe = taps == 3 ? float(ch - 1) * split : 0.0;
    vec2 base = ch < 0 ? p : groundPos + splitAxis * fringe;
    vec4 ground = groundAt(base, ch < 0 || thumb, ch < 0 ? 0.0 : groundSpread, tab && ch >= 0 ? lift : 0.0);
    if (ch < 0) {
      under = ground;
    } else {
      vec3 g = ground.rgb;
      if (ground.a < 1.0) g += lensBackdrop(base, f.n, tab ? lift : 0.0) * (1.0 - ground.a);
      if (taps == 1) seen = g;
      else if (!thumb) {
        // Overlap the three existing rays so a bright detail beyond the
        // bar cannot break up into isolated red, green and blue pixels.
        vec3 weight = ch == 0 ? vec3(0.64, 0.18, 0.04)
                    : ch == 1 ? vec3(0.32, 0.64, 0.32) : vec3(0.04, 0.18, 0.64);
        seen += g * weight;
      } else if (ch == 0) seen.r = g.r;
      else if (ch == 1) seen.g = g.g;
      else seen.b = g.b;
    }
  }

  vec4 result = vec4(under.rgb * (1.0 - shade), under.a + shade * (1.0 - under.a));
  if (cover <= 0.0) return result;

  // Coast: a lens tints what is behind it, under the words, so each word keeps its own color.
  if (!thumb && f.tint.a > 0.0) seen = mix(seen, f.tint.rgb, f.tint.a);
  if (!thumb && uLabeled > 0 && taps > 0) seen = lensLabels(seen, at, labelSpread);

  // A thumb's tint is its paint (a white knob at rest), so it covers rather than colors.
  if (thumb && f.tint.a > 0.0) seen = mix(seen, f.tint.rgb, f.tint.a);
  seen += (1.0 - seen) * f.light * (uOptics.x > 0.5 ? 0.18 : 0.3);
#ifndef GLASS_BAR
  if (thumb) seen = thumbFace(seen, f.n, within / halfMin, toggle);
  if (toggle && within < 1.2 + uPixel) {
    // Sample the local backdrop separately from the transmitted image. A
    // pixel-integrated bevel keeps the tint stable at fractional positions.
    float bevel = rimCoverage(-f.d, 1.2) / max(coverage(f.d), 1e-4);
    // Interpolate the light caught by the two shoulders along the flatter
    // edge. Follow the local color again as the rim turns around each end.
    float reach = max(0.28 * size * abs(f.n.y), uPixel);
    float x = p.x - f.c.x;
    float y = p.y - f.n.y * (0.135 * size);
    vec3 left = sharpAt(vec2(min(p.x, f.c.x - reach), y));
    vec3 right = sharpAt(vec2(max(p.x, f.c.x + reach), y));
    vec3 reflected = mix(left, right, smoothstep(-reach, reach, x));
    seen = mix(seen, reflected, bevel * abs(f.n.y) * lift);
  }
#endif
  if (tab) return vec4(seen * cover, cover) + result * (1.0 - cover);
#ifndef GLASS_BAR
  if (thumb) return vec4(finishThumb(seen, f.n, f.d, toggle) * cover, cover) + result * (1.0 - cover);
#endif
  seen = finish(seen, f.n, f.d);
  // Shade the curved shoulder, leaving the flat centre and its labels clear.
  float rim = rimCoverage(-f.d, uPixel * 0.9) / max(coverage(f.d), 1e-4);
  seen *= 1.0 - barEdge * lift * mix(0.05, 0.075, uOptics.x);
  float shown = smoothstep(0.0, 0.35, lift);
  float catchLight = 0.55 + 0.45 * abs(dot(f.n, uLight.xy));
  float glint = clamp(rim * catchLight * shown, 0.0, 1.0);
  seen += (1.0 - seen) * glint * (uOptics.x > 0.5 ? 0.22 : 0.45);
  float inner = rimCoverage(-f.d - uPixel, uPixel * 0.9) / max(coverage(f.d), 1e-4);
  seen *= 1.0 - inner * shown * (uOptics.x > 0.5 ? 0.23 : 0.15);
  return vec4(seen * cover, cover) + result * (1.0 - cover);
}
#endif

void main() {
  vec2 p = gl_FragCoord.xy * uFragToLocal.xy + uFragToLocal.zw;
#if defined(GLASS_SHADOW)
  // The strips are outside every body. Keep the unshifted local position
  // live as in groundAt: folding the shadow offset into uFragToLocal changes
  // rounding on Metal, enough to flip an alpha byte at fractional scales.
  bool outside = any(greaterThan(abs(p - uBox[0].xy), uBox[0].zw));
  float dark = outside && uParams.z > 0.0 ? uParams.z * shadowAt(p) : 0.0;
  if (uCast > 0.5) dark = castAt(p);
  vec4 color = vec4(0.0, 0.0, 0.0, dark);
#elif defined(GLASS_COMPACT_BAR)
  // Keep a single ground evaluation and label read, even at the tab bevel.
  vec2 sampleAt = p;
  lensLabelAt = p;
  float spread = 0.0;
  float tabLift = 0.0;
  float cover = 0.0;
  float shade = 0.0;
  vec2 n = vec2(0.0, -1.0);
  float d = 1e6;
  if (uLensEnd == 2) {
    vec2 h = uBox[1].zw;
    float radius = min(h.x, h.y);
    d = cornerDistance(shapeCorner(1, p), uOptics.y, n);
    cover = coverage(d) * uShape[1].z;
    lensSelection = cover;
    float lift = uShape[1].x;
    float band = max(1.0, uBox[1].w * 0.45);
    float shoulder = 1.0 - smoothstep(0.0, band, -d);
    vec2 center = uBox[1].xy;
    vec2 image = center + (p - center) / max(uShape[1].y, 1e-3);
    sampleAt = mix(p, image - n * (shoulder * lift * band * 0.24), cover);
    lensLabelAt = sampleAt;
    if (uLensKind == 3 && cover > 0.0) {
      float size = max(2.0 * radius, 1.0);
      float within = max(-d, 0.0);
      vec2 ray = tabRay(p, n, within, size, lift, spread);
      lensLabelAt = mix(p, tabContent(p, n, within, size, lift, center, uShape[1].y), cover);
      tabLift = lift * cover;
      sampleAt = mix(p, ray, cover);
      spread *= tabLift;
    }
    shade = (1.0 - cover) * lift * uShape[1].z * 0.14 * (1.0 - smoothstep(0.0, band, d));
  }
  vec4 color = groundAt(sampleAt, true, spread, tabLift);
  color = vec4(color.rgb * (1.0 - shade), color.a + (1.0 - color.a) * shade);
  if (cover > 0.0) {
    vec3 seen = color.rgb;
    if (color.a < 1.0)
      seen += mix(lensBackdrop(sampleAt, n, tabLift), uShapeTint[1].rgb, uShapeTint[1].a) * (1.0 - color.a);
    if (uLensKind != 3) {
      seen = finish(seen, n, d);
      seen += (1.0 - seen) * rimCoverage(-d, uPixel) * 0.36;
    }
    color = mix(color, vec4(seen, 1.0), cover);
  }
#elif defined(GLASS_SLIDER) || defined(GLASS_SWITCH)
  vec4 color = composeThumb(p);
#elif defined(GLASS_BAR) || defined(GLASS_EXTENDED)
  vec4 color = composeWithLens(p);
#else
  vec4 color = groundAt(p, true, 0.0, 0.0);
#endif
#if !defined(GLASS_SHADOW) && !defined(GLASS_SLIDER) && !defined(GLASS_SWITCH)
  // The shadow only fills what the face and the outline leave open, as if it lay behind them.
  // So it can be taken out of the whole again, also after a lens has refracted it.
  if (uCast > 0.5 && color.a < 1.0)
    color.a = max(0.0, 1.0 - (1.0 - color.a) / max(1.0 - castAt(p), 1e-3));
#endif
  outColor = color * uOpacity;
#ifdef GLASS_PROGRESSIVE
  // Coast: where a progressive blur is almost clear, eight bits round its opacity and its colour apart, and the page
  // under it comes out a step darker from one pixel to the next: a line where the blur begins. So both are rounded
  // here, together and with a grain, as the last thing before they are written, whatever else made it clearer.
  float much = outColor.a * 255.0;
  if (uProgressiveParams.z > 0.0 && much > 0.0 && much < 255.0) {
    float first = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec3 second = fract(first + vec3(0.2547, 0.5069, 0.7513));
    float kept = floor(much + first) / 255.0;
    outColor = vec4(floor(outColor.rgb / outColor.a * kept * 255.0 + second) / 255.0, kept);
  }
#endif
}
