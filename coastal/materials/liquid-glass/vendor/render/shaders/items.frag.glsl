#version 300 es
// Paints one display list item: a rounded, bordered box, its outer box-shadows, or a bitmap,
// clipped by its chain of (rounded) clips. Output is premultiplied, blended ONE, 1 - SRC_ALPHA.
precision highp float;
precision highp int;

in vec2 vPoint;
// Coast: the same place on the page, once what is drawn has been turned.
in vec2 vPlace;
flat in vec4 vRect;
flat in vec4 vRadii;
flat in vec4 vPaint;
flat in vec4 vExtra;
flat in vec4 vInk;
flat in int vKind;
flat in int vClip;
flat in float vOpacity;
flat in float vPixel;
flat in vec2 vBase;

uniform highp sampler2D uScroll;
uniform highp sampler2D uClips;
uniform sampler2D uPage[4];
uniform sampler2D uOverlayBackdrop;
uniform vec2 uOverlayOrigin;

out vec4 outColor;

// Signed distance to a rounded box centred at the origin, radii clockwise from the top left
// (y grows downwards).
// Coast: a negative radius is a continuous corner, the curve of `corners.glsl` as CSS draws it (`tokens/corners.css`):
// a superellipse that reaches further along the edges and passes the same point halfway.
float continuousBox(vec2 p, vec2 halfSize, float radius) {
  float room = min(halfSize.x, halfSize.y);
  radius = max(min(radius, room), 1e-3);
  float ease = clamp(room / radius - 1.0, 0.0, 0.8125);
  float reach = radius * (1.0 + ease);
  vec2 q = abs(p) - halfSize + reach;
  if (min(q.x, q.y) <= 0.0) return max(q.x, q.y) - reach;
  float n = 0.6931472 / -log(1.0 - 0.2928932 / (1.0 + ease));
  vec2 u = q / reach;
  float m = pow(pow(u.x, n) + pow(u.y, n), 1.0 / n);
  return reach * (m - 1.0) / length(pow(u / m, vec2(n - 1.0)));
}

float roundedBox(vec2 p, vec2 halfSize, vec4 radii) {
  float radius = p.x < 0.0 ? (p.y < 0.0 ? radii.x : radii.w) : (p.y < 0.0 ? radii.y : radii.z);
  if (radius < 0.0) return continuousBox(p, halfSize, -radius);
  radius = min(radius, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

float cover(float d) {
  return clamp(0.5 - d / vPixel, 0.0, 1.0);
}

// Abramowitz-Stegun erf: the share of a Gaussian blob past a straight edge.
float gaussianEdge(float x) {
  float a = abs(x) * 0.70710678;
  float t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108)));
  float e = 1.0 - 1.0 / (t * t * t * t);
  return 0.5 * (1.0 + sign(x) * e);
}

vec2 scrollOffset(int index) {
  return texelFetch(uScroll, ivec2(index % 1024, index / 1024), 0).xy;
}

// Vertices follow the rectangle table; the texture has 256 four-texel clip slots per row.
vec2 clipVertex(int index) {
  return texelFetch(uClips, ivec2(index % 1024, index / 1024), 0).xy;
}

float polygonCoverage(vec2 p, int start, int count, bool evenOdd) {
  float edgeSq = 1e20;
  int winding = 0;
  vec2 a = clipVertex(start + count - 1);
  for (int i = 0; i < 64; i++) {
    if (i >= count) break;
    vec2 b = clipVertex(start + i);
    vec2 segment = b - a;
    vec2 point = p - a;
    float u = clamp(dot(point, segment) / max(dot(segment, segment), 1e-8), 0.0, 1.0);
    vec2 gap = point - u * segment;
    edgeSq = min(edgeSq, dot(gap, gap));
    float side = segment.x * point.y - segment.y * point.x;
    if (a.y <= p.y && b.y > p.y && side > 0.0) winding += 1;
    if (a.y > p.y && b.y <= p.y && side < 0.0) winding -= 1;
    a = b;
  }
  bool inside = evenOdd ? (abs(winding) % 2) != 0 : winding != 0;
  return cover(sqrt(edgeSq) * (inside ? -1.0 : 1.0));
}

float maskCoverage(vec2 p, int start, int count) {
  vec3 axis = texelFetch(uClips, ivec2(start % 1024, start / 1024), 0).xyz;
  float t = dot(p, axis.xy) + axis.z;
  vec2 prev = clipVertex(start + 1);
  if (t < prev.x) return prev.y;
  for (int i = 1; i < 16; i++) {
    if (i >= count) break;
    vec2 next = clipVertex(start + 1 + i);
    // Equal positions encode a hard stop. At that position the latter alpha wins.
    if (t < next.x) return mix(prev.y, next.y, (t - prev.x) / (next.x - prev.x));
    prev = next;
  }
  return prev.y;
}

float clipCoverage(vec2 p) {
  float amount = 1.0;
  int index = vClip;
  for (int depth = 0; depth < 8; depth += 1) {
    if (index < 0) break;
    ivec2 at = ivec2((index % 256) * 4, index / 256);
    vec4 rect = texelFetch(uClips, at, 0);
    vec4 radii = texelFetch(uClips, at + ivec2(1, 0), 0);
    vec4 link = texelFetch(uClips, at + ivec2(2, 0), 0);
    vec2 shift = scrollOffset(int(link.x + 0.5)) - vBase;
    vec2 at0 = p - shift;
    vec3 turn = texelFetch(uClips, at + ivec2(3, 0), 0).xyz;
    if (turn.x != 0.0) at0 = turn.yz + (at0 - turn.yz) * mat2(cos(turn.x), sin(turn.x), -sin(turn.x), cos(turn.x));
    vec2 local = at0 - rect.xy;
    if (link.w != 0.0 && any(lessThanEqual(rect.zw, vec2(0.0)))) return 0.0;
    if (link.w > 128.0) {
      amount *= cover(roundedBox(local - rect.zw * 0.5, rect.zw * 0.5, vec4(0.0)));
      if (amount <= 0.0) return 0.0;
      amount *= maskCoverage(local, int(link.z), int(link.w) - 128);
    } else if (link.w != 0.0)
      amount *= polygonCoverage(local, int(link.z), int(abs(link.w)), link.w < 0.0);
    else
      amount *= cover(roundedBox(local - rect.zw * 0.5, rect.zw * 0.5, radii));
    if (amount <= 0.0) return 0.0;
    index = int(link.y + (link.y < 0.0 ? -0.5 : 0.5));
  }
  return amount;
}

void main() {
  vec2 halfSize = vRect.zw * 0.5;
  vec2 p = vPoint - vRect.xy - halfSize;
  vec4 color;
  if (vKind == 1) {
    vec2 along = clamp((vPoint - vRect.xy) / max(vRect.zw, vec2(1e-4)), 0.0, 1.0);
    // Stay half a texel inside the source rect so filtering never reads a neighbour.
    vec2 low = min(vPaint.xy, vPaint.zw) + vExtra.xy * 0.5;
    vec2 high = max(vPaint.xy, vPaint.zw) - vExtra.xy * 0.5;
    vec2 uv = clamp(mix(vPaint.xy, vPaint.zw, along), low, high);
    // Sampler arrays require constant indices in GLSL ES 3.00. The choice is flat
    // over each quad, and every atlas page has only level zero and linear filtering.
    int page = int(vExtra.z);
    if (page == 0) color = texture(uPage[0], uv);
    else if (page == 1) color = texture(uPage[1], uv);
    else if (page == 2) color = texture(uPage[2], uv);
    else color = texture(uPage[3], uv);
    // Coast: `grayscale()`, weighed as CSS does.
    color.rgb = mix(color.rgb, vec3(dot(color.rgb, vec3(0.2126, 0.7152, 0.0722))), vInk.x);
    // Most bitmaps (text runs) are square: no rounded box to cover.
    if (vExtra.w > 0.0 || any(notEqual(vRadii, vec4(0.0)))) color *= cover(roundedBox(p, halfSize, vRadii));
  } else if (vKind == 2) {
    float outer = cover(roundedBox(p, halfSize, vRadii));
    float spread = vExtra.y;
    vec4 radii = vec4(
      sign(vRadii.x) * max(abs(vRadii.x) + spread, 0.0),
      sign(vRadii.y) * max(abs(vRadii.y) + spread, 0.0),
      sign(vRadii.z) * max(abs(vRadii.z) + spread, 0.0),
      sign(vRadii.w) * max(abs(vRadii.w) + spread, 0.0));
    float d = roundedBox(p - vExtra.zw, max(halfSize + spread, vec2(0.0)), radii);
    float shade = vExtra.x > 0.0 ? 1.0 - gaussianEdge(d / vExtra.x) : cover(d);
    // An outer shadow only shows outside the border box it belongs to.
    color = vInk * shade * (1.0 - outer);
  } else {
    float outer = cover(roundedBox(p, halfSize, vRadii));
    vec4 border = vExtra;
    vec4 fill = vPaint * outer;
    if (max(max(border.x, border.y), max(border.z, border.w)) > 0.0) {
      vec2 innerLow = vec2(border.w, border.x);
      vec2 innerSize = max(vRect.zw - vec2(border.y + border.w, border.x + border.z), vec2(0.0));
      vec4 innerRadii = sign(vRadii) * max(abs(vRadii) - vec4(max(border.w, border.x), max(border.x, border.y), max(border.y, border.z), max(border.z, border.w)), vec4(0.0));
      float inner = innerSize.x > 0.0 && innerSize.y > 0.0
        ? cover(roundedBox(vPoint - vRect.xy - innerLow - innerSize * 0.5, innerSize * 0.5, innerRadii))
        : 0.0;
      vec4 ring = vInk * max(outer - inner, 0.0);
      color = ring + fill * (1.0 - ring.a);
    } else {
      color = fill;
    }
  }
  // Empty bitmap texels and the masked centre of an outer shadow stay zero
  // under every clip. Avoid the chain of dependent texture reads there.
  float clipped = 1.0;
  if (vClip >= 0 && any(notEqual(color, vec4(0.0)))) clipped = clipCoverage(vPlace);
  color *= vOpacity * clipped;
  if (vKind == 3 && color.a > 0.0) {
    vec4 destination = texelFetch(uOverlayBackdrop, ivec2(gl_FragCoord.xy - uOverlayOrigin), 0);
    if (destination.a > 0.0) {
      vec3 base = destination.rgb / destination.a;
      vec3 source = color.rgb / color.a;
      vec3 mixed = mix(2.0 * base * source,
        1.0 - 2.0 * (1.0 - base) * (1.0 - source), greaterThan(base, vec3(0.5)));
      // The blend only applies over the destination's covered fraction; output remains
      // premultiplied and uses source-over, including the edge's original CSS opacity.
      color.rgb = mix(color.rgb, mixed * color.a, destination.a);
    }
  }
  outColor = color;
}
