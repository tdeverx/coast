float gaussianEdge(float x) {
  float a = abs(x) * 0.70710678;
  float t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108)));
  float e = 1.0 - 1.0 / (t * t * t * t);
  return 0.5 * (1.0 + sign(x) * e);
}

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

vec3 sharpAt(vec2 local) {
  return textureLod(uBackdrop, local * uLocalToBackdrop.xy + uLocalToBackdrop.zw, 0.0).rgb;
}

// The light comes from straight above (y is down); specular glass turns the same highlights to
// `uLight`, so they slide around the rim toward the pointer and stay exactly as subtle.
const vec2 LIGHT_AXIS = vec2(0.0, -1.0);
const float BEVEL = 1.2;
const float SHADE_DEPTH = 18.0;
const float SHEEN_DEPTH = 6.0;
const float SHADE = 0.019;
const float HAIRLINE_WIDTH = 0.85;
// What `flank` comes to on average round a circle: 1 - 2 / pi.
const float FLANK_OF_CIRCLE = 0.36338023;

// 1 for a circle, 0 for all that is half as long again as it is wide, or has straight sides up to its corners.
float roundness(vec2 h, float r) {
  float least = max(min(h.x, h.y), 1e-3);
  return clamp(3.0 - 2.0 * max(h.x, h.y) / least, 0.0, 1.0) * smoothstep(0.9, 1.0, r / least);
}

// The lighting on the face: a faint shade inside the lit edge and along the flanks, a sheen
// screen-blended just inside the top and bottom, and two thin specular rims on the bevel.
vec3 finish(vec3 seen, vec2 n, float d) {
  if (d > -SHADE_DEPTH) {
    float within = max(-d, 0.0);
    float facing = dot(n, uLight.xy);
    float alignment = abs(facing);
    // Only one of the opposing lights contributes at a time.
    float shine = alignment * alignment * alignment;
    float flank = 1.0 - alignment;
    float bump = smoothstep(0.0, 7.0, within) * (1.0 - smoothstep(7.0, SHADE_DEPTH, within));
    float flankBand = 1.0 - smoothstep(5.0, 17.0, within);
    seen *= 1.0 - (SHADE * max(facing, 0.0) * bump + SHADE * flank * flankBand);
    // The caller multiplies by face coverage. Keep the highlight's weight relative to
    // the covered part of the pixel. 0.85 gives the same area as the old cos^3 bevel.
    float bevel = rimCoverage(-d, 0.85 * BEVEL) / max(coverage(d), 1e-4);
    float gleam = uLighting.x * shine * bevel;
    float carried = 1.0 - clamp(within / SHEEN_DEPTH, 0.0, 1.0);
    float sheen = uLighting.y * shine * carried;
    seen += (1.0 - seen) * sheen;
    seen = min(seen + gleam, vec3(1.0));
  }
  return seen;
}

// Darken only the part of the pixel occupied by the outer hairline. Bound the opacity
// before weighting it, so shades near black cannot turn a sliver into a solid dot.
// `round`: how much of a circle it is (see `roundness`). The line stands outside the glass, so on the flanks
// alone it makes a circle wider than it is high. There the same dark goes all the way round.
float hairline(vec2 p, vec2 n, float d, float round) {
  float band = rimCoverage(d, HAIRLINE_WIDTH);
  float dark = 0.0;
  if (band > 0.0) {
    float flank = mix(1.0 - abs(dot(n, LIGHT_AXIS)), FLANK_OF_CIRCLE, round);
    float strength = uLighting.z * mix(uLighting.w, 1.0, flank);
    float luma = dot(sharpAt(p), LUMA);
    dark = band * min(strength / max(luma, 0.35), 0.9);
  }
  return dark;
}

float thumbHairline(vec2 p, vec2 n, float d) {
  return min((1.45 + 0.6 * abs(n.y)) * hairline(p, n, d, 0.0), 0.95);
}

#if defined(GLASS_SLIDER) || defined(GLASS_SWITCH) || defined(GLASS_EXTENDED) || defined(GLASS_TAB_DISPERSION)
// On a thumb the whole face catches light. Keep saturated fills vivid through
// the glass, with a soft band of shade under the lit shoulder and at the ends.
vec3 thumbFace(vec3 seen, vec2 n, float depth, bool toggle) {
  float facing = dot(n, uLight);
  float flank = 1.0 - abs(facing);
  float shoulder = smoothstep(0.0, 0.5, depth) * (1.0 - smoothstep(0.5, 0.94, depth));
  float shade = max(facing, 0.0) * shoulder;
  float ends = flank * (1.0 - smoothstep(0.16, 0.56, depth));
  vec3 chroma = seen - dot(seen, LUMA);
  seen = mix(seen, vec3(1.0), 0.1) + 0.1 * chroma;
  float shoulderShade = toggle ? 0.16 : 0.05;
  if (toggle) {
    // Let dark backdrops keep their reflected light between the rail and rim.
    shade *= smoothstep(0.08, 0.26, dot(seen, LUMA));
    ends *= 1.35;
  }
  seen = min(seen, vec3(1.0)) * (1.0 - shoulderShade * shade - mix(0.07, 0.145, uOptics.x) * ends);
  return max(seen - 0.032 * shade, vec3(0.0));
}

vec3 finishThumb(vec3 seen, vec2 n, float d, bool toggle) {
  seen = finish(seen, n, d);
  float rim = rimCoverage(-d, uPixel * 0.9) / max(coverage(d), 1e-4);
  return seen * (1.0 - rim * mix(0.16, (toggle ? 0.4 : 0.07) * (1.0 - abs(n.y)), uOptics.x));
}

#endif
