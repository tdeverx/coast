// How each way looks at any moment of it. `p` goes from 0 to 1, `d` is 1 for on and -1 for back. Everything is worked out from those two,
// so a finger can hold it anywhere, and turned round it runs back the way it came.
// F is the picture that leaves, T the one that comes, E stands behind F and G beyond T.

const picture = (n: string) => `
uniform sampler2D u${n}; uniform vec4 c${n}; uniform vec2 s${n};
vec3 ${n}(vec2 q, float a, float soft) {
  vec2 of = s${n} * c${n}.zw; float b = of.x / of.y;
  vec2 fit = a > b ? vec2(1., b / a) : vec2(a / b, 1.);
  float lod = max(0., log2(of.x * fit.x / px.x)) + soft;
  vec2 at = clamp((q - .5) * fit + .5, .001, .999);
  return textureLod(u${n}, c${n}.xy + at * c${n}.zw, lod).rgb;
}`;
/** Out of focus the way a lens is: bright spots open into discs. */
const lens = (n: string) => `
vec3 lens${n}(vec2 q, float a, float r) {
  if (r < .0004) return ${n}(q, a, 0.);
  vec3 sum = vec3(0.); float all = 0., soft = max(0., log2(r * px.y / 3.2));
  for (int i = 0; i < 44; i++) {
    float k = sqrt((float(i) + .5) / 44.), t = float(i) * 2.39996;
    vec3 c = ${n}(q + vec2(cos(t) / a, sin(t)) * k * r, a, soft);
    float w = 1. + 9. * pow(lum(c), 4.); sum += c * w; all += w;
  }
  return sum / all;
}`;

export const head = `#version 300 es
precision highp float;
in vec2 q; out vec4 o;
uniform vec2 px; uniform float p, d, corner; uniform vec3 ground; uniform vec4 card; uniform vec2 ages;
uniform sampler2D uN, uW; uniform vec4 sign; uniform vec2 pivot; uniform float deep;
const float PI = 3.14159265;
float e(float a, float b, float x) { return smoothstep(a, b, x); }
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
/* A box with continuous corners: how far outside of it, in px. */
float box(vec2 at, vec2 half_, float r) {
  float k = min(r * 1.28, min(half_.x, half_.y)); vec2 v = abs(at) - half_ + k;
  vec2 m = max(v, 0.); return min(max(v.x, v.y), 0.) + pow(pow(m.x, 3.) + pow(m.y, 3.), 1. / 3.) - k;
}
${['F', 'T', 'E', 'G'].map(picture).join('')}${['F', 'T'].map(lens).join('')}
vec3 turn(float a);
void main() { o = vec4(turn(px.x / px.y), 1.); }
`;

export const shaders: Record<string, string> = {
  now: `vec3 turn(float a) { return mix(F(q, a, 0.), T(q, a, 0.), clamp(p, 0., 1.)); }`,

  focus: `vec3 turn(float a) {
    float out_ = e(0., .6, p), in_ = 1. - e(.4, 1., p), m = e(.36, .64, p);
    vec3 f = m < 1. ? lensF((q - .5) / (1. + .07 * out_) + .5, a, .05 * out_) : vec3(0.);
    vec3 t = m > 0. ? lensT((q - .5) / (1. + .07 * in_) + .5, a, .05 * in_) : vec3(0.);
    return mix(f, t, m);
  }`,

  layers: `vec3 turn(float a) {
    float r = clamp(p, 0., 1.), x = d > 0. ? q.x : 1. - q.x, edge = 1. - r;
    if (x > edge) return T(vec2(q.x - d * edge * .4, q.y), a, 0.);
    vec2 back = vec2(q.x + d * r * .22, q.y);
    return mix(ground, F(back, a, 0.), (1. - .6 * r) * (1. - .55 * exp(-(edge - x) * px.x / 90.) * e(0., .08, r)));
  }`,

  strip: `vec3 turn(float a) {
    float gap = 8. / px.x, far = 1. + gap, f = -d * p * far, t = d * (1. - p) * far;
    float l = q.x - f; if (l >= 0. && l <= 1.) return F(vec2(l + clamp(f, -1., 1.) * .45, q.y), a, 0.);
    l = q.x - t; if (l >= 0. && l <= 1.) return T(vec2(l + clamp(t, -1., 1.) * .45, q.y), a, 0.);
    /* The spring goes a little past it, and there the one after that is in sight. */
    l = q.x - t - d * far; if (l >= 0. && l <= 1.) return G(vec2(l + d * .45, q.y), a, 0.);
    l = q.x - f + d * far; if (l >= 0. && l <= 1.) return E(vec2(l - d * .45, q.y), a, 0.);
    return ground;
  }`,

  card: `vec3 turn(float a) {
    float k = d > 0. ? p : 1. - p, r = clamp(k, 0., 1.);
    vec4 b = mix(card, vec4(0., 0., px), k); vec2 at = q * px - b.xy - b.zw * .5;
    float off = box(at, b.zw * .5, corner * (1. - e(.75, 1., r))), much = clamp(.5 - off, 0., 1.);
    vec2 under = (q - .5) / (1. + .06 * r) + .5;
    vec3 low = d > 0. ? F(under, a, 0.) : T(under, a, 0.);
    low = mix(ground, low, 1. - .5 * r); low *= 1. - .5 * exp(-max(off, 0.) / 40.) * r;
    if (much <= 0.) return low;
    vec2 i = at / b.zw + .5; float s = b.z / b.w, small = max(0., log2(px.x / b.z)) * .6;
    return mix(low, d > 0. ? T(i, s, small) : F(i, s, small), much);
  }`,

  back: `vec3 turn(float a) {
    float away = e(0., .36, p) * (1. - e(.64, 1., p)), s = 1. - .58 * away, go = e(.2, .8, p), gap = 24. / px.x / .42 * 1.;
    vec2 at = (q - vec2(.5, .46)) / s + vec2(.5, .46); at.x += d * go * (1. + gap);
    float k = floor((at.x + gap * .5) / (1. + gap)), l = at.x - k * (1. + gap); int n = int(k * d);
    vec2 in_ = vec2(l, at.y); float off = box((in_ - .5) * px, px * .5, corner / s * e(0., .25, away)) * s;
    vec3 c = n == 0 ? F(in_, a, away) : n == 1 ? T(in_, a, away) : n == -1 ? E(in_, a, away) : n == 2 ? G(in_, a, away) : ground;
    float lit = n == 0 ? 1. - go : n == 1 ? go : 0.;
    return mix(ground, c, clamp(.5 - off, 0., 1.) * mix(1., mix(.45, 1., lit), away));
  }`,

  name: `/* In curves between the spots instead of straight lines, so a letter stays round at any size. */
  float smoothly(sampler2D t, vec2 v) {
    vec2 n = vec2(textureSize(t, 0)), c = v * n - .5, i = floor(c), f = c - i, g = 1. - f;
    vec2 w0 = g * g * g / 6., w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., w2 = 1. - w0 - w1 - w3, a = w0 + w1, b = w2 + w3;
    vec2 lo = (i - .5 + w1 / a) / n, hi = (i + 1.5 + w3 / b) / n;
    return a.y * (a.x * texture(t, lo).r + b.x * texture(t, vec2(hi.x, lo.y)).r) + b.y * (a.x * texture(t, vec2(lo.x, hi.y)).r + b.x * texture(t, hi).r);
  }
  vec3 turn(float a) {
    float r = clamp(p, 0., 1.), fly = clamp((r - .05) / .8, 0., 1.), far = length(px);
    float s = exp(fly * fly * (3. - 2. * fly) * deep);
    /* From where the logo stands to the middle of the picture, so what it flies into is in front of whoever looks. */
    vec2 hub = mix(sign.xy + pivot * sign.zw, px * vec2(.5, .45), e(.04, .58, r)), v = pivot + (q * px - hub) / (sign.zw * s);
    /* How far inside of a letter, in px. Near the end the letters swell until they meet, so nothing of the old picture is ever left over. */
    vec2 in_ = clamp(v, 0., 1.);
    float inside = smoothly(uW, in_) * sign.z * s - length((v - in_) * sign.zw * s), swell = far * pow(e(.5, .92, r), 2.2);
    vec3 f = mix(ground, F((q - .5) / (1. + .1 * r) + .5, a, 2.5 * e(0., .3, r)), 1. - .68 * e(0., .2, r));
    vec3 t = T((q - .5) / (1. + .16 * (1. - e(.2, 1., r))) + .5, a, 0.);
    /* It takes over from the logo that stands there, in its own colours, and the next picture comes up in it as it grows. */
    vec4 own = textureLod(uN, in_, max(0., -log2(s)));
    /* As drawn while it is small, glow and small print too, and by its shape once it is large. */
    float m = mix(v == in_ ? own.a : 0., clamp(.5 + inside + swell, 0., 1.), e(1.4, 3.2, s)) * e(0., .03, r);
    vec3 ink = own.rgb / max(own.a, .05); ink = mix(ink, vec3(1.), .25 * (1. - lum(ink)) * e(.06, .2, r));
    float open_ = e(.14, .42, r);
    t = mix(ink, t, open_) + (.35 + .6 * t) * exp(-max(inside + swell, 0.) / (2. + min(s, 8.))) * open_ * (1. - e(.6, .9, r));
    return mix(f, t, m);
  }`,

  slats: `vec3 turn(float a) {
    float n = max(5., floor(px.x / 150.)), x = q.x * n, i = min(floor(x), n - 1.), l = x - i, order = d > 0. ? 1. - i / (n - 1.) : i / (n - 1.);
    float t = clamp(p * 1.7 - order * .7, 0., 1.); t = t * t * (3. - 2. * t);
    float c = cos(t * PI * .5), s = sin(t * PI * .5), at = (d > 0. ? l : 1. - l) * (c + s); bool old = at < c;
    float w = old ? at / c : (at - c) / max(s, .0001); w = clamp(d > 0. ? w : 1. - w, 0., 1.);
    vec2 u = vec2((i + w) / n, q.y); float lit = old ? mix(1., .12, s * s) : mix(.12, 1., s * s);
    vec3 v = old ? F(u, a, 0.) : T(u, a, 0.);
    v *= lit; v += .1 * pow(max(0., sin(2. * t * PI * .5)), 6.) * lit;
    return mix(v, ground, (1. - e(0., .02, min(l, 1. - l))) * sin(t * PI));
  }`,

  light: `vec3 turn(float a) {
    float r = clamp(p, 0., 1.), bright = e(.03, .72, lum(T(q, a, 4.)) * .7 + lum(T(q, a, 1.5)) * .3);
    float m = e(0., .42, r * 1.42 - (1. - bright));
    vec3 t = T(q, a, 0.), f = F(q, a, 0.) * (1. - .35 * e(0., .7, r));
    return mix(f, t, m) + (t + .06) * m * (1. - m) * 1.3;
  }`,

  dark: `vec3 turn(float a) {
    float r = clamp(p, 0., 1.), far = length((q - vec2(.55, .42)) * vec2(a, 1.)) / length(vec2(a, 1.));
    float out_ = 1. - e(0., .34, r), in_ = e(.5, 1., r);
    float f = out_ * e(-.25, .35, out_ * 1.25 - far), t = in_ * e(-.25, .35, in_ * 1.25 - far);
    vec3 v = r < .44 ? F(q, a, 0.) * vec3(1., .5 + .5 * out_, .3 + .7 * out_) : T((q - .5) / (1. + .09 * (1. - e(.5, 1., r))) + .5, a, 0.);
    return mix(ground, v, r < .44 ? f : t);
  }`,

  drift: `vec3 turn(float a) {
    float m = e(0., 1., p); vec2 f = (q - vec2(.35, .5)) / (1. + .1 * ages.x) + vec2(.35, .5), t = (q - vec2(.65, .5)) / (1. + .1 * ages.y) + vec2(.65, .5);
    vec3 x = F(f, a, 0.), y = T(t, a, 0.); return sqrt(mix(x * x, y * y, m));
  }`,
};
