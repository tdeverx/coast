// Continuous corners: a squircle at smoothing 0.8125. A corner of radius r keeps a circular arc around its middle
// and eases into each edge over a transition that reaches (1 + s) r from the corner along that
// edge. A side that is too short for its full reach gives up smoothing on that side only, so a
// capsule's ends stay a half circle while its long sides still ease in (its shoulders).
//
// The curve is drawn in polar form around the arc's centre C (r in from both edges): rho = r on
// the arc, and over a transition a cubic Hermite from the arc to the edge's tangent line, plus
// two terms fitted to the Bezier transition (within 0.03% of r for any smoothing up to 0.8125).
const float SQUIRCLE = 0.8125;
const float HALF_PI = 1.5707963;
// The transition's terms below at s = SQUIRCLE, the smoothing of nearly every corner.
const float SQUIRCLE_PA = 0.932660263;
const float SQUIRCLE_INV_SPAN = 0.757316094;
const float SQUIRCLE_ROOT = 1.28847051;
const float SQUIRCLE_M1 = 1.38235843;
const float SQUIRCLE_K1 = -0.0616609565;
const float SQUIRCLE_K2 = 0.5811269;

// A transition of smoothing s, at polar angle psi from the edge's own axis: rho / r and its
// derivative with psi. psi runs from the arc's end (pi/2 - pi/4 s) to the edge (pi/2 + atan s).
vec2 transition(float s, float psi) {
  bool squircle = abs(s - SQUIRCLE) < 1e-6;
  float pa = squircle ? SQUIRCLE_PA : HALF_PI - 0.7853982 * s;
  vec2 result = vec2(1.0, 0.0);
  if (s >= 1e-3 && psi > pa) {
    float invSpan, root, m1, k1, k2;
    if (squircle) {
      invSpan = SQUIRCLE_INV_SPAN;
      root = SQUIRCLE_ROOT;
      m1 = SQUIRCLE_M1;
      k1 = SQUIRCLE_K1;
      k2 = SQUIRCLE_K2;
    } else {
      float span = HALF_PI + atan(s) - pa;
      invSpan = 1.0 / span;
      root = sqrt(1.0 + s * s);
      m1 = s * root * span;
      float s2 = s * s;
      k1 = s2 * (-0.76417 + s * (0.00658 + s * (1.63745 - 0.77474 * s)));
      k2 = s2 * (0.29963 + s * (-0.15395 + s * (0.60184 + 0.57503 * s)));
    }
    float u = clamp((psi - pa) * invSpan, 0.0, 1.0);
    float u2 = u * u;
    float v = 1.0 - u;
    float rootMinus1 = root - 1.0;
    float hermite = 1.0 + u2 * ((3.0 - 2.0 * u) * rootMinus1 + (u - 1.0) * m1);
    float dHermite = u * (6.0 * v * rootMinus1 + (3.0 * u - 2.0) * m1);
    float bump = u2 * v * v;
    float dBump = 2.0 * u * v * v - 2.0 * u2 * v;
    float value = hermite + k1 * bump + k2 * bump * u;
    float slope = dHermite + k1 * dBump + k2 * (dBump * u + bump);
    result = vec2(value, slope * invSpan);
  }
  return result;
}

// Where a point lies against a shape: in the frame of the corner that owns it (q: the point
// measured from that corner's arc centre, r in from both edges), with the corner's smoothing
// along each of its edges.
struct Corner {
  vec2 q;
  vec2 side;
  float r;
  float sTop;
  float sSide;
  float edge;
  float span;
  // Field.r: the radius of the corner on the point's side of the centre
  float quadrant;
};

Corner cornerOf(vec2 p, vec4 box, vec4 radii, vec4 splits, float smoothing) {
  vec2 rel = p - box.xy;
  vec2 h = box.zw;
  // Each corner owns the part of the shape nearest it. Splits are precomputed per shape on the
  // CPU (0 on all sides for equal nonzero radii, proportional otherwise).
  float splitY = rel.x < 0.0 ? splits.x : splits.y;
  bool top = rel.y < splitY;
  float splitX = top ? splits.z : splits.w;
  bool left = rel.x < splitX;
  float r = left ? (top ? radii.x : radii.w) : (top ? radii.y : radii.z);
  float shareY = top ? splitY + h.y : h.y - splitY;
  float shareX = left ? splitX + h.x : h.x - splitX;
  Corner c;
  c.r = min(r, min(shareX, shareY));
  float qr = rel.x < 0.0 ? (rel.y < 0.0 ? radii.x : radii.w) : (rel.y < 0.0 ? radii.y : radii.z);
  c.quadrant = min(qr, min(h.x, h.y));
  float most = SQUIRCLE * clamp(smoothing, 0.0, 1.0);
  // Smoothing along the horizontal edge (it eases into the top or bottom) and the vertical one.
  c.sTop = c.r > 1e-3 ? clamp(shareX / c.r - 1.0, 0.0, most) : 0.0;
  c.sSide = c.r > 1e-3 ? clamp(shareY / c.r - 1.0, 0.0, most) : 0.0;
  // Measured from the owning corner, not mirrored about the middle: a corner's region can
  // reach past the middle when it is the larger of the two on its side.
  c.side = vec2(left ? -1.0 : 1.0, top ? -1.0 : 1.0);
  c.q = rel * c.side - (h - c.r);
  c.edge = max(c.q.x, c.q.y) - c.r;
  c.span = length(c.q);
  return c;
}

// The corner lies between the rays (1, -sSide) and (-sTop, 1).
bool inCurve(Corner c) {
  return c.r > 1e-3 && c.span > 1e-4 && c.q.y >= -c.sSide * c.q.x && c.q.x >= -c.sTop * c.q.y;
}

// Circular on both sides, the curve is the arc itself: rho = r, no slope.
bool circular(Corner c) {
  return c.sTop < 1e-3 && c.sSide < 1e-3;
}

// The curve in polar form around the arc's centre, at the point: rho and its slope relative to rho.
vec2 curveAt(Corner c) {
  float phi = atan(c.q.y, c.q.x);
  // The top's transition is measured from the x axis, the side's (mirrored) from the y axis.
  bool useTop = phi > 0.7853982;
  vec2 shape = transition(useTop ? c.sTop : c.sSide, useTop ? phi : HALF_PI - phi);
  return vec2(c.r * shape.x, (useTop ? shape.y : -shape.y) / shape.x);
}

// Signed distance and outward normal. Exact along the straight edges; in a corner, the distance to the
// curve along its normal, to first order, and never deeper than the nearest edge's line.
float cornerDistance(Corner c, float bezel, out vec2 normal) {
  normal = vec2(0.0, -1.0);
  float d = c.edge;
  if (inCurve(c)) {
    vec2 u = c.q / c.span;
    if (circular(c)) {
      normal = u * c.side;
      d = max(c.span - c.r, c.edge);
    } else {
      vec2 curve = curveAt(c);
      float invStretch = inversesqrt(1.0 + curve.y * curve.y);
      normal = (u - curve.y * vec2(-u.y, u.x)) * invStretch * c.side;
      d = max((c.span - curve.x) * invStretch, c.edge);
    }
  } else if (max(c.q.x, c.q.y) > 0.0) {
    // Beside one straight edge.
    normal = (c.q.x > c.q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) * c.side;
  } else {
    // Along the straight edges, lean towards every edge that is nearly as close, so the bend
    // turns smoothly around tight corners instead of folding along the diagonal.
    vec2 w = exp((c.q - max(c.q.x, c.q.y)) / max(bezel * 0.35, 1.0));
    normal = normalize(w * c.side);
  }
  return d;
}

float coverage(float d) {
  // A soft pixel footprint in local units, including at fractional display scales.
  return 1.0 - smoothstep(-0.8 * uPixel, 0.8 * uPixel, d);
}

// Coverage of a thin stroke that fades from the boundary toward positive d. Average
// three nested strokes to approximate a smoothstep falloff across its width. Subtract
// the same silhouette each time so the stroke never overlaps the opposite side.
float rimCoverage(float d, float width) {
  float stroke = 0.0;
  if (d > -0.8 * uPixel && d < width + 0.8 * uPixel) {
    float inner = coverage(d - width * 0.173);
    float middle = coverage(d - width * 0.5);
    float outer = coverage(d - width * 0.827);
    stroke = max((7.0 * (inner + outer) + 16.0 * middle) / 30.0 - coverage(d), 0.0);
  }
  return stroke;
}
