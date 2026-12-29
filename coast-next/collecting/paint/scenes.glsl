#version 300 es
// Every picture on a card, painted. Each scene knows how far away its things are, which becomes the relief of the card.
// p.y goes from 0 at the foot to 1 at the top, p.x is 0 in the middle. V is the other picture of a rare card.
precision highp float;
uniform vec2 R; uniform float V, PX; uniform int S, DEPTH;
out vec4 result;
#define PI 3.14159265
#define L(c, m, z) { float _m = clamp(m, 0., 1.); col = mix(col, c, _m); dep = mix(dep, z, _m); }
vec3 col; float dep;
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
float ridge(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * (1. - abs(2. * n(p) - 1.)); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float F(float d) { return smoothstep(PX, -PX, d); }
float glow(float d, float r) { return exp(-max(d, 0.) / r); }
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
/** A tower that is narrower at the top. */
float taper(vec2 p, float high, float foot, float top) { float w = mix(foot, top, clamp(p.y / high, 0., 1.)); return max(abs(p.x) - w, max(-p.y, p.y - high)); }
vec3 ramp(float t, vec3 a, vec3 b, vec3 c, vec3 d) { t = clamp(t, 0., 1.) * 3.; return t < 1. ? mix(a, b, smoothstep(0., 1., t)) : t < 2. ? mix(b, c, smoothstep(0., 1., t - 1.)) : mix(c, d, smoothstep(0., 1., t - 2.)); }
float stars(vec2 p, float many) {
  float s = 0.;
  for (int k = 0; k < 3; k++) { float z = 34. + float(k) * 27.; vec2 g = p * z + float(k) * 17.3, i = floor(g); float r = h(i); vec2 at = vec2(h(i + 3.1), h(i + 7.7)) * .7 + .15; float size = .05 + .10 * pow(h(i + 1.7), 6.); s += step(1. - many * .13, r) * smoothstep(size * 1.6, 0., length(fract(g) - at)) * (.35 + .65 * h(i + 9.)); }
  return s;
}
/** Water up to the horizon: how much of the light lies on it, for a light over `x`. */
float shine(vec2 p, float horizon, float x, float wide) {
  float d = max(horizon - p.y, .0001), z = .06 / (d + .012);
  float w = fbm(vec2(p.x * z * 5. + 3., z * 26.)) * .65 + n(vec2(p.x * z * 14., z * 60.)) * .35;
  return smoothstep(.5, .72, w + .20 * exp(-pow((p.x - x) / (wide + d * .5), 2.))) * exp(-pow((p.x - x) / (wide * 2. + d * 1.3), 2.));
}
float swell(vec2 p, float horizon) { float d = max(horizon - p.y, .0001), z = .06 / (d + .012); return fbm(vec2(p.x * z * 3., z * 18.)); }
/** The lighthouse, standing on 0. `on` is how much its lamp gives. */
void lighthouse(vec2 p, float s, vec3 body, vec3 shade, float on, float side) {
  vec2 q = p / s;
  float t = taper(q, 1., .105, .072) * s;
  float round_ = clamp(q.x / .1 * side, -1., 1.);
  vec3 c = mix(shade, body, smoothstep(-.9, .9, round_));
  c = mix(c, mix(shade * vec3(.8, .3, .35), body * vec3(1., .34, .36), smoothstep(-.9, .9, round_)), step(.5, fract(q.y * 2.5 + .02)));
  L(c, F(t), .75)
  L(shade * .5, F(box(q - vec2(0., 1.012), vec2(.105, .014)) * s), .78)
  L(mix(shade * .45, vec3(1., .93, .7), on), F(box(q - vec2(0., 1.085), vec2(.052, .062)) * s), .8)
  for (float i = -1.; i < 2.; i++) L(shade * .3, F(box(q - vec2(i * .034, 1.085), vec2(.004, .062)) * s), .8)
  L(shade * .4, F(max(abs(q.x) - (.075 - (q.y - 1.147) * .75), max(1.147 - q.y, q.y - 1.23)) * s), .8)
  L(shade * .4, F(seg(q, vec2(0., 1.2), vec2(0., 1.29)) * s - .006 * s), .8)
  L(shade * .25, F((box(q - vec2(.0, .08), vec2(.024, .05)) - .01) * s), .75)
  L(mix(shade * .25, vec3(1., .8, .45), on * .8), F(box(q - vec2(.01, .55), vec2(.012, .026)) * s), .75)
}
/** Light that leaves a lamp to one side. */
float beam(vec2 p, vec2 from, float a, float wide, float far) { vec2 q = rot(-a) * (p - from); float w = .004 + q.x * wide; return q.x < 0. ? 0. : smoothstep(w, w * .15, abs(q.y)) * exp(-q.x / far) * (.75 + .5 * fbm(p * 7.)); }
float cliff(vec2 p, float x, float top, float slope) { float e = x + (top - p.y) * -slope - .05 * fbm(vec2(p.y * 9., 2.)) - .03 * n(vec2(p.y * 38., 7.)); return max(e - p.x, p.y - top - .012 * n(vec2(p.x * 24., 1.))); }

void lamp(vec2 p) {
  float H = .335; vec3 lit = vec3(.99, .95, .88);
  col = mix(ramp((p.y - H) / .66, vec3(1., .80, .52), vec3(.97, .47, .50), vec3(.62, .30, .55), vec3(.20, .17, .42)), ramp((p.y - H) / .66, vec3(.13, .29, .42), vec3(.05, .14, .30), vec3(.03, .07, .20), vec3(.02, .03, .11)), V);
  float c = fbm(vec2(p.x * 2.2 + 4., p.y * 7.)), sun = length(p - vec2(-.17, H + .035));
  col += mix(vec3(1., .5, .25) * .5 * glow(sun, .16), vec3(0), V);
  col = mix(col, mix(vec3(1., .72, .62), vec3(.10, .20, .34), V), smoothstep(.5, .85, c) * smoothstep(1., .45, p.y) * .75);
  col += stars(p, 1.) * V * smoothstep(H, .7, p.y); dep = .1 + .1 * c;
  L(vec3(1., .96, .80), F(sun - .062) * (1. - V), .3)
  vec2 at = vec2(.165, .44);
  float b = beam(p, at + vec2(0., .345), PI - .13, .085, .9) + .7 * beam(p, at + vec2(0., .345), -.10, .085, .7);
  col += vec3(1., .88, .62) * b * mix(.30, .95, V);
  if (p.y < H) {
    float s = swell(p, H), d = (H - p.y) / H; dep = .25 + d * .3 + .12 * s;
    col = mix(mix(vec3(.80, .43, .46), vec3(.13, .17, .33), smoothstep(-.1, .75, d + .35 * (s - .5))), mix(vec3(.08, .20, .30), vec3(.015, .04, .10), d), V);
    col += mix(vec3(1., .70, .42), vec3(.95, .8, .5) * .45, V) * shine(p, H, -.17, .05);
  }
  float k = cliff(p, .06, .45, .62), t = fbm(p * vec2(9., 22.));
  L(mix(mix(vec3(.13, .08, .15), vec3(.60, .28, .30), smoothstep(.45, .8, t) * smoothstep(.10, -.02, -k)), vec3(.03, .05, .09) * (1. + t), V), F(k), .6 + .25 * t)
  lighthouse(p - at, .32, mix(lit, vec3(.40, .46, .58), V), mix(vec3(.45, .28, .38), vec3(.08, .11, .19), V), 1., -1.);
  col += vec3(1., .85, .55) * glow(length(p - at - vec2(0., .347)), .022) * mix(.5, 1.2, V);
}
void lowWater(vec2 p) {
  float H = .47; vec3 sky = ramp((abs(p.y - H)) / .55, vec3(1., .91, .74), vec3(.96, .78, .66), vec3(.60, .76, .78), vec3(.27, .48, .60));
  col = sky; float c = fbm(vec2(p.x * 1.7 + 9., p.y * 9.)); dep = .08;
  col = mix(col, vec3(1., .93, .85), smoothstep(.52, .8, c) * .6 * smoothstep(H, H + .1, p.y));
  float sun = length(p - vec2(.11, H + .10)); L(vec3(1., .985, .92), F(sun - .034), .2) col += vec3(1., .7, .4) * .30 * glow(sun, .09);
  L(vec3(.48, .57, .62), F(p.y - H - .018 * fbm(vec2(p.x * 6., 1.)) - .012) * step(H, p.y), .2)
  lighthouse(p - vec2(-.24, H + .016), .085, vec3(.93, .9, .86), vec3(.42, .45, .52), 0., 1.);
  if (p.y < H) {
    float d = (H - p.y) / H, z = .06 / (H - p.y + .012), m = fbm(vec2(p.x * z * 2.4 + 5., z * 9.)), r = fbm(vec2(p.x * z * 20., z * 70.));
    vec3 wet = mix(sky, vec3(.35, .42, .46), .18), sand = mix(vec3(.79, .66, .53), vec3(.42, .33, .31), d) * (.86 + .28 * r);
    float pool = smoothstep(.47, .53, m - .06 * d); col = mix(wet, sand, pool); dep = .25 + d * .35 + .1 * pool;
    col += vec3(1., .8, .5) * .35 * (1. - pool) * exp(-pow((p.x - .11) / .04, 2.));
  }
  for (float i = 0.; i < 6.; i++) { float a = i / 5.; vec2 q = p - vec2(mix(.34, .10, a), mix(.24, .445, a)); float s = mix(1., .22, a); L(vec3(.20, .17, .20), F(box(q - vec2(.006 * sin(i * 3.), .055 * s), vec2(.0055 * s, .055 * s))), .6) L(vec3(.20, .17, .20), F(box(q + vec2(.004 * sin(i * 9. + q.y * 200.), .035 * s), vec2(.005 * s, .035 * s))) * .35, .4) }
  vec2 q = rot(-.10) * (p - vec2(-.07, .205)); float hull = max(length(vec2(q.x * .60, q.y - .115)) - .135, q.y - .035 + .10 * q.x * q.x * -2.6);
  L(vec3(.30, .17, .19), smoothstep(.03, -.03, length((p - vec2(-.07 + .006 * sin(p.y * 420.), .135)) * vec2(.62, 2.6)) - .09) * .55, .4)
  L(mix(vec3(.17, .19, .24), vec3(.62, .24, .20), smoothstep(-.012, .0, q.y + .018 * 1.) ), F(hull), .85)
  L(vec3(.94, .86, .74), F(abs(q.y - .031 - .26 * q.x * q.x) - .0055) * F(abs(q.x) - .165), .9)
  L(vec3(.30, .2, .2), F(abs(hull + .012) - .0012) * step(q.y, .02), .85) L(vec3(.36, .25, .22), F(seg(q, vec2(-.02, .05), vec2(.20, -.055)) - .0045), .95)
}
void fogSignal(vec2 p) {
  col = ramp(p.y, vec3(.20, .35, .39), vec3(.48, .62, .62), vec3(.72, .79, .75), vec3(.44, .56, .60)); dep = .05;
  float l = length(p - vec2(-.17, .715)); lighthouse(p - vec2(-.17, .44), .255, vec3(.62, .72, .70), vec3(.50, .61, .61), 1., 1.);
  col += vec3(1., .85, .55) * (.75 * glow(l, .05) + .25 * glow(l, .2));
  for (float i = 0.; i < 4.; i++) { float f = fbm(vec2(p.x * 1.8 + i * 4., p.y * 4.5 - i)); L(mix(vec3(.74, .81, .78), vec3(.42, .56, .58), i / 4.), smoothstep(.35, .8, f + .45 * smoothstep(.22, .0, abs(p.y - .50 + i * .07))) * .72, .1 + .06 * i) }
  float H = .30; if (p.y < H + .05) { float s = swell(p, H + .05); L(mix(vec3(.36, .50, .53), vec3(.07, .16, .20), smoothstep(H + .04, 0., p.y) + .5 * (s - .5)), smoothstep(H + .05, H - .06, p.y), .3 + .3 * s) }
  vec2 q = rot(.13) * (p - vec2(.09, .175)); vec3 iron = vec3(.10, .13, .16), red = vec3(.76, .20, .17);
  float lit = smoothstep(.09, -.09, q.x);
  L(mix(red * .42, red, lit), F(max(box(q - vec2(0., .035), vec2(.098, .046)) - .012, -.02 - q.y)), .8)
  L(vec3(.93, .87, .78) * mix(.5, 1., lit), F(box(q - vec2(0., .048), vec2(.110, .010))), .82)
  for (float i = -1.; i < 2.; i += 2.) L(iron, F(seg(q, vec2(i * .078, .09), vec2(i * .022, .335)) - .0065), .85)
  L(iron, F(seg(q, vec2(-.052, .195), vec2(.052, .195)) - .005), .85) L(iron, F(box(q - vec2(0., .342), vec2(.036, .008))), .85)
  float bell = max(abs(q.x) - (.020 + .030 * smoothstep(.29, .215, q.y) + .010 * smoothstep(.232, .212, q.y)), max(.212 - q.y, q.y - .30)); L(mix(vec3(.35, .24, .12), vec3(.92, .72, .38), lit), F(bell), .95)
  L(vec3(1., .55, .35), F(length(q - vec2(0., .372)) - .021), .9) col += vec3(1., .28, .14) * (1.1 * glow(length(q - vec2(0., .372)) - .02, .028) + .35 * glow(length(q - vec2(0., .372)), .12));
  float w = p.y - .165 - .012 * sin(p.x * 26.) - .014 * fbm(vec2(p.x * 9., 3.)); L(mix(vec3(.12, .24, .28), vec3(.55, .68, .68), smoothstep(-.018, .0, w) * .7), F(w), .7 + .2 * fbm(p * vec2(10., 40.)))
  L(vec3(.80, .86, .82), smoothstep(.55, .85, fbm(vec2(p.x * 2.4 - 2., p.y * 6.))) * .35 * smoothstep(.45, .1, p.y), .5)
}
void drowned(vec2 p) {
  col = ramp(p.y, vec3(.004, .05, .11), vec3(.01, .17, .27), vec3(.05, .42, .50), vec3(.50, .88, .80)); dep = .05;
  vec2 s = p - vec2(.06, 1.25); float a = atan(s.x, -s.y); float ray = pow(n(vec2(a * 15., 1.)), 2.) * .8 + pow(n(vec2(a * 41., 4.)), 3.) * .5;
  col += vec3(.45, .85, .72) * ray * smoothstep(.05, 1., p.y) * .75; col += vec3(.7, 1., .9) * smoothstep(.5, .9, ridge(vec2(p.x * 6., p.y * 22.))) * smoothstep(.86, 1., p.y) * .6;
  for (float i = 0.; i < 3.; i++) { float g = .10 + .07 * (2. - i) + .10 * fbm(vec2(p.x * 3.5 + i * 7., i)); L(mix(vec3(.02, .19, .27), vec3(.004, .04, .08), i / 2.), F(p.y - g), .25 + i * .18) }
  for (float i = 0.; i < 9.; i++) { float x = -.42 + i * .105 + .03 * sin(i * 5.), hi = .22 + .24 * h1(i + 2.), y = p.y; if (abs(x) < .13) continue; float bend = x + .030 * sin(y * 15. + i * 2.) * y * 3.; float leaf = abs(p.x - bend) - (.007 + .008 * abs(sin(y * 48. + i))) * smoothstep(hi, hi * .55, y); L(vec3(.01, .10, .11), F(max(leaf, y - hi)), .7) }
  vec2 q = rot(-.09) * (p - vec2(.0, .43)); float y = q.y; float w = .052 + .085 * smoothstep(.14, -.16, y) + .042 * smoothstep(-.09, -.175, y) - .035 * smoothstep(.09, .15, y);
  float bell = max(abs(q.x) - w, max(-.175 - y, y - .15)), round_ = q.x / w; vec3 metal = mix(vec3(.02, .10, .13), vec3(.23, .62, .55), pow(clamp(.62 - .75 * abs(round_ + .22), 0., 1.), 1.4) * 1.7);
  metal = mix(metal, vec3(.10, .30, .28), smoothstep(.45, .75, fbm(q * 26.)) * .7); metal += vec3(.4, .8, .65) * .35 * smoothstep(.02, .15, y) * ray;
  L(vec3(.008, .05, .08), F(length(q - vec2(.03, -.20)) - .028), .7) L(metal, F(bell), .72 + .25 * sqrt(max(0., 1. - round_ * round_)))
  L(metal * .45, F(max(abs(y + .115) - .0035, bell)), .8) L(metal * .45, F(max(abs(y + .134) - .002, bell)), .8) L(metal * .5, F(max(abs(y - .075) - .003, bell)), .8)
  for (float i = 0.; i < 15.; i++) { vec2 o = q - vec2(0., .165 + i * .036); float ring = mod(i, 2.) < 1. ? abs(length(o * vec2(1.7, 1.)) - .019) - .0045 : box(o, vec2(.0045, .019)) - .002; L(mix(vec3(.02, .12, .15), vec3(.16, .5, .48), p.y), F(ring), .8) }
  for (float i = 0.; i < 26.; i++) { vec2 b = vec2(.12 * sin(i * 7.1) * (.4 + i / 26.) + .13, .22 + .75 * i / 26.); float r = .004 + .011 * h1(i); float d = length(p - b) - r; col += vec3(.6, 1., .92) * (F(abs(d + .002) - .0012) * .7 + F(length(p - b - r * vec2(-.35, .4)) - r * .2) * .8); dep = mix(dep, .95, F(d)); }
}
void stairs(vec2 p) {
  vec2 q = p - vec2(.015, .53); float r = length(q), a = atan(q.y, q.x); float t = log(r / .055) / .34 - a / (2. * PI); float turn = floor(t), f = fract(t);
  float steps = a / (2. * PI) + turn, k = steps * 26., e = fract(k); float deep = exp(-(turn + a / 6.28) * .55);
  vec3 warm = mix(vec3(.20, .07, .06), vec3(1., .70, .34), clamp(.10 / r, 0., 1.)); vec3 stone = mix(vec3(.10, .09, .15), warm, .30 + .8 * exp(-r * 4.2));
  float light_ = .55 + .45 * cos(a - 2.2); col = stone * (1.15 - .75 * e) * mix(.6, 1.15, light_) * (.8 + .4 * fbm(q * 18.)); dep = .15 + r * .9 + .2 * (1. - e);
  col = mix(col, stone * .16, smoothstep(.70, .74, f)); col = mix(col, vec3(.96, .70, .36) * (.35 + .8 * exp(-r * 2.6)), smoothstep(.022, .008, abs(f - .70)) ); dep += .12 * smoothstep(.03, .0, abs(f - .70));
  float bar = smoothstep(.10, .03, abs(fract(k * 1.) - .5) * 1.) * step(.74, f); col = mix(col, stone * .75, bar * .7); col *= 1. - .55 * smoothstep(.74, 1., f) * (1. - bar);
  float c = r - .056; L(vec3(1., .93, .74), F(c), .1) for (float i = 0.; i < 4.; i++) L(vec3(.45, .22, .12), F(abs(dot(q, vec2(cos(i * PI / 4. + .2), sin(i * PI / 4. + .2)))) - .0018) * F(c), .12) L(vec3(.45, .22, .12), F(abs(r - .027) - .0018), .12)
  col += vec3(1., .62, .25) * (.55 * glow(max(c, 0.), .05) + .15 * glow(r, .3)) * step(0., c); col *= 1.05 - .75 * smoothstep(.35, .8, r);
}
void blackRock(vec2 p) {
  float c = fbm(vec2(p.x * 2.4, p.y * 3.8) + 1.6 * fbm(p * 2.8)); col = mix(ramp(p.y, vec3(.42, .44, .60), vec3(.25, .24, .42), vec3(.12, .10, .23), vec3(.045, .035, .10)), vec3(.52, .46, .68), smoothstep(.46, .8, c) * .55); dep = .1 + .2 * c;
  float x = .13; float d = 9.; vec2 a = vec2(.17, 1.02); for (float i = 0.; i < 13.; i++) { vec2 b = a + vec2((h1(i + 3.) - .56) * .10, -.055); d = min(d, seg(p, a, b) - .0030 * (1. - i / 16.)); if (i == 3. || i == 6.) { vec2 e = b; for (float j = 0.; j < 5.; j++) { vec2 g = e + vec2((h1(j + i * 9.) - .2) * .07 * (i == 3. ? 1. : -1.), -.032); d = min(d, seg(p, e, g) - .0014 * (1. - j / 6.)); e = g; } } a = b; }
  col += vec3(.72, .70, 1.) * (.75 * glow(d, .018) + .38 * glow(d, .13)); L(vec3(1., .98, 1.), F(d), .4)
  float rock = max(max(abs(p.x + .06 + (p.y - .30) * .18) - (.205 - .33 * (p.y - .20)) - .055 * (fbm(vec2(p.y * 11., 2.)) - .5) - .03 * n(p * 34.), p.y - .635 - .05 * fbm(vec2(p.x * 16., 3.))), -p.y); float t = ridge(p * vec2(9., 7.));
  L(mix(vec3(.035, .03, .07), vec3(.42, .40, .62), smoothstep(.58, .86, t) * smoothstep(-.2, .14, p.x)), F(rock), .5 + .3 * t)
  lighthouse(p - vec2(-.115, .645), .12, vec3(.52, .50, .66), vec3(.12, .11, .2), 1., 1.); col += vec3(1., .8, .45) * .9 * glow(length(p - vec2(-.115, .775)), .02); col += vec3(1., .85, .6) * .45 * beam(p, vec2(-.115, .775), .22, .07, .6);
  for (float i = 0.; i < 5.; i++) { float s = 1. - i / 5., k = .40 - i * .083; float w = k + (.028 + .018 * i) * sin(p.x * (15. - i * 2.) + i * 2.3) + .035 * fbm(vec2(p.x * 6. + i * 5., i)); float f = p.y - w; vec3 sea = mix(vec3(.03, .07, .15), vec3(.20, .30, .46), s); float streak = fbm(vec2(p.x * 6. + f * 9., f * 34. + i * 3.)); sea += vec3(.35, .42, .55) * smoothstep(.55, .8, streak) * .55 * smoothstep(-.13, 0., f); L(sea, F(f), .45 + i * .11)
    float foam = smoothstep(.45, .7, n(vec2(p.x * 60., f * 70. + i * 9.)) * .5 + .6 * fbm(vec2(p.x * 15., i))) ; L(vec3(.80, .86, .96), smoothstep(-.075, -.004, f) * step(f, 0.) * smoothstep(.50, .74, fbm(vec2(p.x * 13. + f * 30., f * 26. + i * 7.)) + .20 * smoothstep(-.03, 0., f)) * .9, .55 + i * .11) L(vec3(.88, .92, 1.), F(abs(f + .002) - .0022 * (.3 + foam)) * .9, .6 + i * .1) }
  float sp = length((p - vec2(-.20, .40)) * vec2(1., .62)); L(vec3(.88, .92, 1.), smoothstep(.17, .0, sp) * smoothstep(.45, .75, fbm(p * 15.) + .30 * smoothstep(.12, 0., sp)) * .85, .8)
  vec2 rq = rot(.24) * p; col += vec3(.6, .65, .9) * smoothstep(.965, 1., n(vec2(rq.x * 210., rq.y * 9.))) * .30;
}
void wreckers(vec2 p) {
  float H = .36; col = ramp((p.y - .2) / .8, vec3(.93, .55, .33), vec3(.42, .24, .36), vec3(.13, .13, .28), vec3(.04, .05, .14)); col += stars(p, .8) * smoothstep(.55, .9, p.y); dep = .05;
  vec2 m = p - vec2(.035, .635); float r = length(m); col += vec3(1., .72, .45) * .30 * glow(r - .19, .11); L(mix(vec3(1., .88, .66), vec3(.93, .69, .47), smoothstep(.42, .62, fbm(m * 9. + 3.))), F(r - .195), .2)
  float c = fbm(vec2(p.x * 1.9 + 6., p.y * 11.)); L(vec3(.30, .19, .30), smoothstep(.55, .75, c) * .75 * smoothstep(.45, .6, p.y) * smoothstep(.9, .7, p.y), .25)
  if (p.y < H) { float s = swell(p, H); L(mix(vec3(.50, .28, .32), vec3(.07, .07, .15), (H - p.y) / H * 1.6 + .5 * (s - .5)), 1., .25 + .2 * s) col += vec3(1., .72, .42) * shine(p, H, .035, .07); }
  vec2 q = rot(.21) * (p - vec2(.02, .335)); vec3 wood = vec3(.055, .035, .06);
  float hull = max(q.y - .055 - .9 * q.x * q.x - .035 * step(.17, q.x) , max(-.06 - q.y, abs(q.x + .01) - .215 - .30 * q.y)); L(wood, F(hull), .55)
  for (float i = 0.; i < 3.; i++) { float x = -.125 + i * .125, hi = .44 - .09 * abs(i - 1.); L(wood, F(box(q - vec2(x, .05 + hi * .5), vec2(.0045, hi * .5))), .55) for (float j = 0.; j < 3.; j++) { float y = .15 + j * .105; if (y > hi) continue; float w = .066 - j * .013; L(wood, F(box(rot(.05 * sin(i * 4. + j)) * (q - vec2(x, y)), vec2(w, .0030))), .55) float sail = max(abs(q.x - x) - w * .92, max(q.y - y, y - .070 - q.y + .02 * sin(q.x * 40. + i))); if (h1(i * 3. + j) > .42) L(vec3(.16, .09, .12), F(sail) * (.65 + .35 * step(.4, n(q * 60.))), .5) } L(wood, F(seg(q, vec2(x, .05 + hi), vec2(x + .13 - i * .02, .06)) - .0011), .5) L(wood, F(seg(q, vec2(x, .05 + hi), vec2(x - .13 + i * .01, .06)) - .0011), .5) }
  L(wood, F(seg(q, vec2(.20, .09), vec2(.335, .17)) - .0045), .55)
  float land = p.y - .205 + .24 * smoothstep(-.42, .30, p.x) * .55 - .03 * fbm(vec2(p.x * 7., 3.)); float g = fbm(p * vec2(9., 30.)); L(mix(vec3(.06, .035, .05), vec3(.30, .14, .10), g * smoothstep(.5, 0., length(p - vec2(-.16, .15)))), F(land), .75 + .15 * g)
  for (float i = 0.; i < 2.; i++) { vec2 f = p - (i < 1. ? vec2(-.165, .155) : vec2(.19, .075)); float s = i < 1. ? 1. : .62; f /= s; float w = f.x + .025 * (fbm(vec2(f.x * 9., f.y * 13.)) - .5) * smoothstep(0., .1, f.y) * 3.; float fl = abs(w) - .036 * smoothstep(.145, .0, f.y) * smoothstep(-.02, .02, f.y); col += vec3(1., .42, .12) * (.75 * glow(length(f - vec2(0., .04)), .06) + .25 * glow(length(f), .2)); L(mix(vec3(1., .42, .08), vec3(1., .93, .6), smoothstep(.0, -.022, fl)), step(f.y, .135) * F(fl * s) * smoothstep(-.012, .01, f.y), .95) for (float j = -1.; j < 2.; j++) L(vec3(.05, .025, .03), F((seg(f, vec2(-.045 * j - .025, -.012), vec2(.045 * j + .02, .012)) - .006) * s), .95) }
  for (float i = 0.; i < 3.; i++) { vec2 f = p - vec2(-.075 + i * .043, .108 - i * .010); f /= .85; float man = min(length(f - vec2(0., .078)) - .0105, taper(f, .068, .017, .009)); L(vec3(.05, .025, .04), F(man * .85), .95) L(vec3(1., .5, .2), F(abs(man + .001) - .0010) * step(f.x, -.002) * .8, .95) }
}
void lightsOut(vec2 p) {
  col = ramp(p.y, vec3(.10, .19, .27), vec3(.04, .09, .19), vec3(.02, .04, .12), vec3(.01, .02, .07)); vec2 q = rot(.62) * (p - vec2(.02, .62)); float w = q.y + .09 * (fbm(q * 3.) - .5); float b = exp(-w * w * 26.), c = fbm(q * vec2(5., 8.) + 3.), k = ridge(q * vec2(4., 7.) + 8.);
  col += b * (mix(vec3(.22, .30, .55), vec3(.85, .55, .60), smoothstep(.35, .7, c)) * (.35 + .75 * c)) * (1. - .75 * V * .6); col *= 1. - .72 * b * smoothstep(.62, .85, k) * smoothstep(.16, .0, abs(w)); dep = .1 + b * .3 * c;
  col += (stars(p, 1.6) + stars(p * 1.7 + 4., 2.6) * (b * 1.2 + .25) * .8) * mix(1., .6, V);
  float me = seg(p, vec2(-.29, .93), vec2(-.12, .83)); float along = clamp(dot(p - vec2(-.29, .93), vec2(.17, -.10)) / .0389, 0., 1.); col += vec3(.9, .97, 1.) * F(me - .0022 * along) * along * 1.2; col += vec3(.7, .8, 1.) * .4 * glow(length(p - vec2(-.12, .83)), .012);
  float H = .235; if (p.y < H) { float s = swell(p, H); L(mix(vec3(.07, .15, .22), vec3(.01, .025, .06), (H - p.y) / H + .4 * (s - .5)), 1., .3 + .2 * s) col += vec3(.55, .65, .85) * shine(p, H, .22, .10) * .5; }
  float hill = p.y - .315 + 1.15 * pow(abs(p.x + .02), 1.7) - .018 * fbm(vec2(p.x * 14., 2.)); L(vec3(.012, .02, .045) + V * vec3(.09, .07, .05) * smoothstep(-.12, 0., hill), F(hill), .6)
  vec2 at = vec2(-.02, .305); float on = V; if (V > .5) { col += vec3(1., .87, .6) * (beam(p, at + vec2(0., .345), .20, .10, .8) + beam(p, at + vec2(0., .345), PI - .32, .10, .8)); }
  lighthouse(p - at, .32, mix(vec3(.10, .14, .23), vec3(.40, .40, .46), V), vec3(.015, .025, .06), on, 1.); col += V * vec3(1., .82, .5) * (1.2 * glow(length(p - at - vec2(0., .347)), .03) + .3 * glow(length(p - at - vec2(0., .347)), .14));
  L(vec3(1., .72, .35), F(box(p - at - vec2(-.058, .018), vec2(.0055, .008))) * (1. - V) , .8)
}
/** The great lens of the lamp: the legendary card. */
void greatLens(vec2 p) {
  vec2 q = p - vec2(0., .5); q *= 1.24; float r = length(q), a = atan(q.y, q.x); col = mix(vec3(.09, .03, .14), vec3(.02, .02, .07), smoothstep(.2, .7, r)); dep = .05; float shift = V * .33;
  float ribs = 24.; for (float i = 0.; i < 2.; i++) { float s = i < 1. ? -1. : 1.; vec2 o = vec2(q.x, abs(q.y)); }
  float k = r < .11 ? 0. : floor((r - .11) / .0365) + 1., f = r < .11 ? r / .11 : fract((r - .11) / .0365); bool outer = k > 8.;
  if (!outer) { float hue = k * .082 + .16 * sin(a * 2. + k * .7) + shift + .05 * f; vec3 sp = .56 + .44 * cos(6.283 * (hue + vec3(.0, .22, .47))); vec3 gold = mix(sp, vec3(1., .80, .46), .42); float facet = floor(a / (2. * PI) * ribs * (k < 1. ? .0 : 1.) + mod(k, 2.) * .5); float g = h1(facet + k * 31.); float light_ = .5 + .5 * cos(a * 1. - 2.1 + k * .55);
    float lens = k < 1. ? sqrt(max(0., 1. - f * f)) : 1. - f; col = gold * (.20 + .95 * pow(lens, .8)) * (.55 + .75 * light_) * (.86 + .28 * g); dep = .35 + .5 * lens; col += vec3(1., .96, .86) * pow(smoothstep(.55, 1., lens), 3.) * (k < 1. ? .75 : .28) * (.4 + light_);
    float edge = min(f, 1. - f); if (k > 0.) { col = mix(col, vec3(.16, .07, .08), smoothstep(.10, .03, f)); col += vec3(1., .85, .6) * smoothstep(.06, .0, abs(f - .13)) * .5; float sp2 = abs(fract(a / (2. * PI) * ribs + mod(k, 2.) * .5) - .5); col *= 1. - .35 * smoothstep(.485, .5, sp2); } }
  float ring = abs(r - .412) - .012; vec3 brass = mix(vec3(.30, .16, .07), vec3(1., .80, .45), .5 + .5 * cos(a * 2. - 1.4)); L(brass, F(ring), .9)
  if (r > .424) { float fan = pow(.5 + .5 * cos(a * 24.), 6.); col += vec3(1., .62, .30) * fan * .55 * exp(-(r - .42) * 5.); col += vec3(1., .55, .4) * .25 * glow(r - .42, .10); col += stars(p, .8) * .6; }
  for (float i = 0.; i < 12.; i++) { float t = i * PI / 6.; L(vec3(1., .88, .6), F(length(q - .412 * vec2(cos(t), sin(t))) - .0065), 1.) }
  col += vec3(1., .93, .75) * (.5 * exp(-abs(q.y) * 95.) * exp(-abs(q.x) * 3.6) + .45 * glow(r, .05));
}

/* Space */
void planet(vec2 p, vec2 at, float r, vec3 a, vec3 b, vec3 c, vec2 sun, float bands, float seed) {
  vec2 q = (p - at) / r; float d = length(q); if (d < 1.) { float z = sqrt(1. - d * d); vec3 no = vec3(q, z); vec2 s = rot(.32) * q; float y = s.y + .06 * (fbm(vec2(s.x * 2.2 / (.5 + z), s.y * 7.) + seed) - .5) * 2.; float t = fbm(vec2(seed, y * bands)) * .65 + .35 * fbm(vec2(s.x * 3. / (.4 + z) + seed, y * bands * 3.)); vec3 k = mix(mix(a, b, smoothstep(.30, .52, t)), c, smoothstep(.52, .74, t)); float l = dot(no, normalize(vec3(sun, .42))); L(k * smoothstep(-.18, .85, l) * 1.25 + b * .5 * pow(1. - z, 3.) * smoothstep(-.1, .5, l), F((d - 1.) * r), .3 + .5 * z) }
  else col += b * .55 * glow((d - 1.) * r, .018 + .05 * r) * smoothstep(-.35, .7, dot(normalize(q), normalize(sun)));
}
void space(vec2 p, vec3 a, vec3 b, float seed) { float c = fbm(p * 2.4 + seed + fbm(p * 3.1 + seed)); col = vec3(.012, .016, .04) + a * smoothstep(.40, .80, c) * .75 + b * smoothstep(.48, .85, fbm(p * 3.2 - seed)) * .6; col += stars(p, 1.3); dep = .1 * c; }
/** The station: a wheel seen from the side, with wings of panels. */
void station(vec2 p, float s, float a, vec3 lit, vec3 shade) {
  vec2 q = rot(a) * p / s; float w = length(q * vec2(1., 2.7)); float l = smoothstep(.9, -.9, q.x - q.y);
  for (float i = -1.; i < 2.; i += 2.) { vec2 o = q - vec2(i * 1.62, 0.); L(vec3(.10, .17, .36) + vec3(.25, .4, .7) * l * (.35 + .65 * step(.12, fract(o.x * 5.5)) * step(.12, fract(o.y * 4.4 + .5))), F(box(o, vec2(.40, .30)) * s), .7) L(shade, F(box(q - vec2(i * 1.1, 0.), vec2(.16, .02)) * s), .7) }
  L(mix(shade, lit, l * (.5 + .5 * step(.5, fract(atan(q.y * 2.7, q.x) * 7.6)))), F((abs(w - 1.) - .11) * s * .5), .8) L(mix(shade, lit, l), F((abs(dot(q, vec2(.3, .95))) - .022) * s) * F((w - .9) * s), .75) L(mix(shade, lit, l), F((abs(dot(q, vec2(.95, -.4))) - .035) * s) * F((w - .9) * s), .75)
  L(mix(shade, lit, l * 1.2), F((box(q, vec2(.15, .27)) - .05) * s), .9) for (float i = 0.; i < 14.; i++) { float t = i / 14. * 2. * PI; L(vec3(1., .85, .5), F((length(q - vec2(cos(t), sin(t) / 2.7)) - .024) * s), .9) }
}
void arrival(vec2 p) {
  space(p, vec3(.05, .16, .30), vec3(.10, .07, .24), 3.); planet(p, vec2(.20, .23), .42, mix(vec3(.10, .32, .48), vec3(.05, .09, .16), V), mix(vec3(.45, .72, .84), vec3(.09, .15, .26), V), mix(vec3(.96, .93, .86), vec3(.14, .2, .3), V), mix(vec2(-.8, .75), vec2(.9, .9), V), 5.5, 2.);
  if (V > .5) { vec2 q = (p - vec2(.20, .23)) / .42; float d = length(q); if (d < 1.) { float m = smoothstep(.52, .72, fbm(q * 5. + 4.)); float g = step(.62, n(q * 80.)) * n(q * 31.); col += vec3(1., .72, .32) * g * m * 1.5 * (1. - d * d * .6) * smoothstep(.7, -.4, dot(q, normalize(vec2(.9, .9)))); } }
  float o = abs(length((rot(-.35) * (p - vec2(.20, .23))) * vec2(1., 1.)) - .60); col += vec3(.5, .8, 1.) * F(o - .0008) * .28;
  station(p - vec2(-.105, .665), .118, .30, vec3(.95, .96, 1.), vec3(.13, .16, .24));
  vec2 s = p - vec2(-.225, .30); s = rot(-.95) * s; col += vec3(.55, .85, 1.) * smoothstep(.007, 0., abs(s.y)) * smoothstep(-.20, 0., s.x) * step(s.x, 0.) * .9; L(vec3(.92, .95, 1.), F(max(abs(s.y) - (.021 - s.x) * .32, max(-s.x - .002, s.x - .021))), .9)
}
void darkSide(vec2 p) {
  space(p, vec3(.13, .05, .16), vec3(.03, .06, .18), 7.); vec2 q = p - vec2(0., .60); float r = length(q), a = atan(q.y, q.x); float k = r - .185; float co = fbm(vec2(a * 3.2, 2. + r)) * .7 + .3 * fbm(vec2(a * 11., 5.)); co = mix(co, fbm(vec2((a + 6.2832) * 3.2, 2. + r)), 0.);
  col += vec3(1., .86, .66) * (1.5 * glow(k, .010) + .62 * glow(k, .055) * (.3 + 1.4 * co) + .32 * glow(k, .17) * co * 1.6); L(vec3(.008, .008, .018), F(k), .35) col += vec3(1., .95, .85) * F(abs(k) - .0016); vec2 g = q - .185 * vec2(cos(.72), sin(.72)); col += vec3(1., .95, .85) * (1.1 * glow(length(g), .020) + .6 * exp(-abs(g.y) * 180.) * exp(-abs(g.x) * 13.) + .6 * exp(-abs(g.x) * 180.) * exp(-abs(g.y) * 13.));
  for (float i = 0.; i < 3.; i++) { float f = p.y - .26 + i * .075 - .10 * ridge(vec2(p.x * (2.4 + i) + i * 4., i)) + .03; float rim = smoothstep(-.022, 0., f); L(mix(vec3(.018, .018, .035), vec3(.42, .27, .21), rim * (1. - i * .28) * (.4 + .6 * fbm(p * 30.))), F(f), .5 + i * .18) }
  vec2 u = p - vec2(-.135, .262); L(vec3(.02, .02, .035), F(seg(u, vec2(0.), vec2(0., .10)) - .0035), .9) vec2 di = rot(-.75) * (u - vec2(.006, .118)); L(vec3(.02, .02, .035), F(max(length(di * vec2(1., 1.) - vec2(0., .035)) - .055, di.y - .006)), .9) L(vec3(.95, .68, .46), F(abs(di.y - .006) - .0014) * F(abs(di.x) - .047), .95) L(vec3(.02, .02, .035), F(seg(di, vec2(0.), vec2(0., .045)) - .0016), .95) L(vec3(1., .3, .25), F(length(di - vec2(0., .047)) - .0045), 1.)
}
void greenhouse(vec2 p) {
  space(p, vec3(.04, .12, .20), vec3(.05, .05, .15), 11.); planet(p, vec2(.17, .80), .115, vec3(.07, .22, .45), vec3(.30, .55, .80), vec3(.92, .95, .95), vec2(-.7, .5), 3.6, 5.);
  float g = p.y - .27 - .05 * fbm(vec2(p.x * 5., 1.)); float t = fbm(p * vec2(9., 26.)); L(mix(vec3(.16, .17, .22), vec3(.52, .53, .57), t) * (.5 + .7 * smoothstep(.0, .3, p.y)), F(g - .05), .3 + .2 * t)
  vec2 q = p - vec2(-.015, .285); float r = length(q), R0 = .235; float in_ = max(r - R0, -q.y); col += vec3(.30, .95, .55) * .32 * glow(max(in_, 0.), .06);
  vec3 bg = mix(vec3(.78, 1., .72), vec3(.07, .36, .28), clamp(r / R0 + .15, 0., 1.)); L(bg, F(in_), .55)
  for (float i = 0.; i < 34.; i++) { float x = (h1(i) - .5) * .42, y = h1(i + 40.) * .13 * (1. - abs(x) * 2.2), s = .020 + .035 * h1(i + 9.); vec2 o = q - vec2(x, y); float a = atan(o.y, o.x); float leaf = length(o) - s * (.62 + .38 * abs(cos(a * 2.5 + i))); L(mix(vec3(.02, .20, .17), vec3(.16, .62, .32), h1(i + 5.) * .9), F(max(leaf, in_ + .006)), .6 + .2 * h1(i)) if (h1(i + 77.) > .72) L(vec3(1., .42, .46), F(max(length(o) - .0085, in_ + .006)), .85) }
  for (float i = 0.; i < 2.; i++) { float x = -.075 + i * .15; float tr = abs(q.x - x - .02 * sin(q.y * 22. + i)) - .0055; L(vec3(.05, .15, .13), F(max(tr, max(q.y - .125, -q.y))), .8) for (float j = 0.; j < 7.; j++) { float an = -.2 + j / 6. * 3.5; vec2 tip = vec2(x + .012, .125) + .075 * vec2(cos(an), sin(an) * .55 - .02); float fr = seg(q, vec2(x + .012, .125), tip) - .0055 * smoothstep(.09, .0, length(q - vec2(x + .012, .125))) ; L(vec3(.10, .47, .27), F(max(fr, in_ + .004)), .85) } }
  vec3 wire = vec3(.88, .98, .94); float ln = 9.; for (float i = -3.; i < 4.; i++) { float e = i / 4.; float el = abs(length(vec2(q.x / max(abs(e), .001), q.y)) - R0) * max(abs(e), .02); if (i == 0.) el = abs(q.x); ln = min(ln, el); } for (float i = 1.; i < 4.; i++) ln = min(ln, abs(q.y - R0 * sin(i * .38)));
  L(wire, F(max(ln - .0011, in_)) * .75, .95) L(wire, F(max(abs(r - R0) - .004, -q.y)), 1.) L(wire * vec3(.75, 1., .85), smoothstep(.045, .0, abs(length(q - vec2(-.05, .06)) - .155)) * F(in_) * smoothstep(.02, -.12, q.x) * smoothstep(.05, .14, q.y) * .45, .97)
  L(vec3(.30, .32, .37), F(box(q + vec2(0., .012), vec2(.262, .013))), .9) L(vec3(.12, .13, .17), F(box(q - vec2(.0, .012), vec2(.026, .030)) - .004), .95) L(vec3(1., .88, .55), F(box(q - vec2(.0, .012), vec2(.019, .024))), .95)
  float f = p.y - .19 - .06 * fbm(vec2(p.x * 4. + 9., 3.)); float cr = fbm(p * vec2(14., 40.) + 4.); L(mix(vec3(.07, .08, .11), vec3(.36, .38, .42), cr) + vec3(.05, .24, .13) * glow(length(p - vec2(0., .22)), .12), F(f), .75 + .2 * cr) for (float i = 0.; i < 7.; i++) { vec2 o = (p - vec2((h1(i + 3.) - .5) * .75, .03 + .13 * h1(i + 8.))) * vec2(1., 2.8); float s = .018 + .03 * h1(i); L(vec3(.055, .06, .09), F(length(o) - s) * .85, .7) L(vec3(.52, .54, .58), F(abs(length(o) - s) - .0022) * smoothstep(.0, -.02, o.y), .9) }
}
void ringRoad(vec2 p) {
  space(p, vec3(.18, .09, .10), vec3(.05, .05, .16), 17.); vec2 c = vec2(-.10, .60); vec2 q = rot(.33) * (p - c); float e = length(q * vec2(1., 3.6)); bool front = q.y < 0.; float band = fbm(vec2(e * 34., 1.)) * .6 + .4 * n(vec2(e * 120., 3.)); float in_ = smoothstep(.27, .285, e) * smoothstep(.62, .59, e) * (1. - smoothstep(.0, .012, .012 - abs(e - .455))); vec3 ice = mix(vec3(.45, .27, .22), vec3(1., .88, .70), band); float m = in_ * (.35 + .65 * band);
  if (!front) L(ice, m, .3) planet(p, c, .20, vec3(.72, .42, .28), vec3(.94, .72, .48), vec3(1., .92, .76), vec2(.75, .5), 7., 9.); float sh = smoothstep(.21, .19, abs((rot(.33) * (p - c)).x + .11)); if (front) L(ice, m, .75)
  for (float i = 0.; i < 60.; i++) { float d = h1(i + 5.); vec2 o = vec2((h1(i) - .5) * 1.9, .40 - .46 * d * d - .10 * h1(i + 60.) + (h1(i) - .5) * -.32); float s = .003 + .032 * d * d * d; vec2 r = p - o; float a = atan(r.y, r.x); float k = length(r) - s * (.72 + .5 * n(vec2(a * 1.6 + 6. , i * 3.))); vec3 rock = mix(vec3(.10, .06, .08), vec3(.93, .70, .52), smoothstep(-.8, .9, dot(r / s, vec2(.7, .55)) + (fbm(r * 60. + i) - .5) * .9)); L(rock, F(k), .5 + .5 * d) }
  float d = p.y + .02 - .13 * smoothstep(-.4, .4, p.x); vec2 v = rot(-.33) * (p - vec2(.145, .435)); col += vec3(.4, .8, 1.) * smoothstep(.005, 0., abs(v.y)) * smoothstep(-.30, 0., v.x) * step(v.x, 0.); L(vec3(.95, .97, 1.), F(max(abs(v.y) - (.030 - v.x) * .28, max(-v.x, v.x - .030))), 1.) L(vec3(.25, .30, .42), F(max(abs(v.y) - (.016 - v.x) * .9, max(-v.x, v.x - .010))), 1.)
}
void redShift(vec2 p) {
  vec3 a = mix(vec3(1., .30, .10), vec3(.18, .42, 1.), V), b = mix(vec3(1., .72, .28), vec3(.62, .85, 1.), V), d = mix(vec3(.45, .04, .05), vec3(.05, .08, .42), V); space(p, d * .5, d * .35, 23.); vec2 q = p - vec2(.02, -.03); float r = length(q), R0 = .50, an = atan(q.x, q.y); float f = fbm(vec2(an * 5., r * 9. - 2.));
  col += a * (.85 * glow(r - R0, .030) + .42 * glow(r - R0, .13) * (.6 + .9 * f)); vec2 s = q / R0; if (r < R0) { float z = sqrt(1. - r * r / (R0 * R0)); vec2 u = s / (.45 + z) * 3.2; float g = ridge(u * 1.6 + fbm(u * 1.4) * 1.5), k = fbm(u * 3. + 4.); L(mix(mix(d, a, smoothstep(.45, .75, g)), b, smoothstep(.66, .95, g * .75 + k * .4)) * (.55 + .75 * pow(1. - z, .8)), 1., .4 + .4 * z * g) }
  for (float i = 0.; i < 2.; i++) { vec2 o = vec2(i < 1. ? -.245 : .27, i < 1. ? .405 : .37); vec2 e = p - o; float arc = abs(length(e * vec2(1.25, 1.)) - (.085 + .02 * i)) - .006 * (.3 + n(vec2(atan(e.y, e.x) * 5., i))); arc = max(arc, R0 - r + .004); col += b * .9 * F(arc) + a * .5 * glow(max(arc, 0.), .014); }
  station(p - vec2(-.01, .73), .082, -.18, mix(vec3(1., .66, .46), vec3(.75, .88, 1.), V), mix(vec3(.28, .09, .08), vec3(.08, .13, .26), V)); float si = length(p - vec2(-.01, .73)); col += b * .12 * glow(si, .10);
}
/** The bird the station is named after, in the stars: the legendary card. */
void kestrel(vec2 p) {
  space(p, vec3(.04, .10, .26), vec3(.16, .05, .24), 31.); vec2 q = p - vec2(0., .53); q = rot(.16) * q; float x = abs(q.x); float wing = .15 * sin(min(x / .33, 1.) * 2.5) - .02; float top = wing + .055 * smoothstep(.40, .05, x) , low = wing - .035 * smoothstep(.40, .33, x) - .15 * smoothstep(.36, .02, x) - .030 * abs(sin(x * 50.)) * smoothstep(.05, .2, x) * smoothstep(.40, .34, x); float w = max(max(q.y - top, low - q.y), x - .385); float body = length(vec2(q.x * 2.4, (q.y - .015))) - .125; float head = length((q - vec2(0., .165)) * vec2(1.15, 1.)) - .036; float tail = max(abs(q.x) - .028 - (-.09 - q.y) * .30, max(q.y + .06, -.31 - q.y - .02 * cos(q.x * 40.))); float bird = min(min(w, body), min(head, tail));
  float t = fbm(q * 9. + fbm(q * 14.)), hue = V * .4 + t * .5 + x * 1.1; vec3 fire = .55 + .45 * cos(6.283 * (hue + vec3(.02, .16, .34))); fire = mix(fire, mix(vec3(1., .66, .34), vec3(.42, .85, 1.), V), .45);
  col += fire * (.55 * glow(bird, .016) + .25 * glow(bird, .07)); float soft = smoothstep(.006, -.022, bird); L(fire * (.62 + 1.1 * smoothstep(.2, .7, t)) + vec3(1., .95, .85) * pow(smoothstep(.45, .85, t), 3.) * .8, soft, .5 + .4 * t) float fe = smoothstep(.40, .5, abs(fract((x + q.y * .55) * 19.) - .5)) * soft * smoothstep(.05, .12, x); col *= 1. - .30 * fe; col += stars(p * 1.4 + 2., 3.) * soft * .9;
  vec2 at[9] = vec2[9](vec2(0., .185), vec2(-.12, .135), vec2(-.25, .13), vec2(-.375, .055), vec2(.12, .135), vec2(.25, .13), vec2(.375, .055), vec2(0., -.05), vec2(0., -.30)); float li = 9.; li = min(li, seg(q, at[0], at[1])); li = min(li, seg(q, at[1], at[2])); li = min(li, seg(q, at[2], at[3])); li = min(li, seg(q, at[0], at[4])); li = min(li, seg(q, at[4], at[5])); li = min(li, seg(q, at[5], at[6])); li = min(li, seg(q, at[0], at[7])); li = min(li, seg(q, at[7], at[8])); L(vec3(1., .97, .9), F(li - .0011) * .75, .95)
  for (int i = 0; i < 9; i++) { vec2 o = q - at[i]; float s = length(o); L(vec3(1.), F(s - .0055), 1.) col += vec3(1., .95, .85) * (.55 * glow(s, .010) + .5 * exp(-abs(o.x) * 420.) * exp(-abs(o.y) * 42.) + .5 * exp(-abs(o.y) * 420.) * exp(-abs(o.x) * 42.)); }
}

/* Desert */
void dune(vec2 p, float base, float amp, float freq, float ph, vec3 lit, vec3 shade, float z) { float x = p.x * freq + ph; float f = base + amp * (sin(x) + .35 * sin(x * 2.3 + ph)); float d = p.y - f; float slope = cos(x) + .35 * 2.3 * cos(x * 2.3 + ph) * .5; float ed = smoothstep(-.25, .25, slope + (fbm(vec2(p.x * 5., d * 6.)) - .5) * .7 - d * 1.5); float rip = .5 + .5 * sin((d * 1. + .05 * sin(p.x * 9. + ph) + .025 * fbm(p * 7.)) * 420. / (1. + abs(d) * 14.)); L(mix(shade, lit, ed) * (.90 + .14 * rip) * (1. + d * .9), F(d), z + .1 * ed) }
void camel(vec2 p, float s, vec3 c) { vec2 q = p / s; float d = length((q - vec2(0., .56)) * vec2(.62, 1.)) - .165; d = min(d, length((q - vec2(-.03, .72)) * vec2(1., 1.1)) - .10); for (float i = 0.; i < 4.; i++) d = min(d, seg(q, vec2(-.19 + i * .125, .5), vec2(-.21 + i * .13 + .04 * sin(i * 2.4), 0.)) - .025); d = min(d, seg(q, vec2(.22, .55), vec2(.37, .80)) - .042); d = min(d, seg(q, vec2(.37, .84), vec2(.49, .81)) - .036); d = min(d, taper(q - vec2(-.03, .78), .26, .10, .035)); d = min(d, length(q - vec2(-.03, 1.08)) - .055); L(c, F(d * s), .85) }
void firstDune(vec2 p) {
  col = mix(ramp((p.y - .3) / .7, vec3(1., .80, .42), vec3(1., .56, .24), vec3(.90, .35, .20), vec3(.58, .17, .18)), ramp((p.y - .3) / .7, vec3(.30, .36, .55), vec3(.13, .20, .42), vec3(.06, .10, .27), vec3(.03, .05, .15)), V); dep = .05; float c = fbm(vec2(p.x * 1.4, p.y * 12.)); col = mix(col, mix(vec3(1., .74, .40), vec3(.25, .32, .52), V), smoothstep(.5, .8, c) * .45); col += stars(p, 1.) * V * smoothstep(.5, .8, p.y);
  vec2 s = p - vec2(.04, .60); float r = length(s) - mix(.175, .105, V); col += mix(vec3(1., .55, .2), vec3(.5, .6, .8), V) * .35 * glow(r, .12); vec3 di = mix(mix(vec3(1., .82, .42), vec3(1., .97, .78), smoothstep(-.17, .12, s.y)), mix(vec3(.95, .95, .92), vec3(.75, .79, .84), smoothstep(.45, .62, fbm(s * 13. + 3.))), V); L(di, F(r), .2)
  vec3 a = mix(vec3(.98, .58, .28), vec3(.30, .36, .52), V), b = mix(vec3(.50, .14, .14), vec3(.05, .07, .16), V); dune(p, .43, .030, 6., 1.3, mix(a, vec3(1., .72, .45), .4 * (1. - V)), mix(b, a, .35), .3); dune(p, .335, .045, 4.6, 3.6, a, b, .45);
  for (float i = 0.; i < 4.; i++) { float x = -.255 + i * .098; float X = x * 4.6 + 3.6; camel(p - vec2(x, .335 + .045 * (sin(X) + .35 * sin(X * 2.3 + 3.6)) - .004), .058, mix(vec3(.22, .05, .07), vec3(.015, .02, .06), V)); } dune(p, .17, .065, 4.1, .4, a * .92, b * .85, .65); dune(p, .015, .055, 5.6, 2.7, a * .72, b * .6, .85);
}
void theWell(vec2 p) {
  float H = .30; col = ramp((p.y - H) / .7, vec3(.98, .58, .42), vec3(.45, .25, .46), vec3(.13, .12, .34), vec3(.03, .04, .15)); col += stars(p, 1.6) * smoothstep(.42, .75, p.y); dep = .05; vec2 m = p - vec2(-.17, .80); float mo = max(length(m) - .050, .044 - length(m - vec2(.022, .014))); L(vec3(1., .95, .82), F(mo), .3) col += vec3(.6, .6, .8) * .25 * glow(length(m), .06);
  dune(p, H + .055, .022, 7., .8, vec3(.62, .32, .38), vec3(.26, .12, .26), .25); dune(p, H + .012, .014, 5., 3., vec3(.42, .20, .28), vec3(.15, .07, .18), .35);
  vec2 t = p - vec2(.115, H - .004); vec2 T = t; float y = t.y; float te = max(max(abs(t.x) - .115 * (1. - y / .15) - .012 * sin(y * 24.), y - .145), -y); L(mix(vec3(.72, .22, .13), vec3(1., .74, .38), exp(-length(t - vec2(0., .03)) * 13.) * 1.35), F(te), .6) L(mix(vec3(.94, .62, .34), vec3(.55, .16, .12), step(.5, fract(atan(t.x, .16 - y) * 3.2 + .5))), F(te) * .35, .62) L(vec3(1., .93, .65), F(max(abs(t.x) - .020 * (1. - y / .10), max(y - .09, -y))), .65) col += vec3(1., .5, .2) * .35 * glow(length(t - vec2(0., .04)), .10);
  for (float i = 0.; i < 3.; i++) { float x = i < 1. ? -.235 : i < 2. ? -.10 : .285, hi = i < 1. ? .40 : i < 2. ? .27 : .20; vec2 q = p - vec2(x, H - .01); float be = .05 * (q.y / hi) * (q.y / hi) * (i < 2. ? 1. : -1.); L(vec3(.045, .025, .07), F(max(abs(q.x - be) - .0085 * (1. - .35 * q.y / hi) - .0018 * abs(sin(q.y * 170.)), max(q.y - hi, -q.y))), .7) vec2 o = q - vec2(.05 * (i < 2. ? 1. : -1.), hi); for (float j = 0.; j < 9.; j++) { float an = -.55 + j / 8. * 4.25, le = .115 * hi / .3; vec2 di = vec2(cos(an), sin(an)); float al = dot(o, di) / le, ac = dot(o, vec2(-di.y, di.x)) + .28 * le * al * al * sign(di.x + .001) * 1.; float lf = max(abs(ac) - .013 * (1. - al) * (.55 + .45 * step(.35, fract(al * 15.))) * smoothstep(0., .2, al) - .001, max(-al, al - 1.) * le); L(mix(vec3(.03, .045, .09), vec3(.10, .15, .17), h1(j)), F(lf), .75) } }
  if (p.y < H) { vec2 k = vec2(p.x, 2. * H - p.y); float d = H - p.y, wob = .010 * sin(d * 190. + 5. * n(vec2(p.x * 7., d * 26.))) * smoothstep(0., .08, d); float yy = k.y + wob; vec3 re = ramp((yy - H) / .5, vec3(.92, .50, .38), vec3(.36, .20, .40), vec3(.09, .09, .26), vec3(.03, .04, .13)); vec2 u = vec2(p.x + wob - .115, d); re = mix(re, vec3(1., .62, .28), F(abs(u.x) - .115 * (1. - d / .15)) * step(d, .145) * .75); for (float i = 0.; i < 2.; i++) { float x = i < 1. ? -.235 : -.10, hi = i < 1. ? .40 : .27; re = mix(re, vec3(.04, .03, .08), F(abs(p.x + wob * 1.5 - x - .05 * d * d / hi / hi) - .0085) * step(d, hi)); } re += stars(vec2(p.x, k.y), 1.) * .4 * smoothstep(.15, .3, d); L(re, 1., .4 + .1 * n(vec2(p.x * 20., d * 150.))) L(vec3(1., .75, .55), F(abs(p.y - H + .003) - .0012) * .6, .5) }
  float sh = p.y - .085 - .10 * smoothstep(.10, .45, abs(p.x + .05)) - .02 * fbm(vec2(p.x * 9., 5.)); L(vec3(.055, .03, .07), F(sh), .85) for (float i = 0.; i < 40.; i++) { float x = (h1(i) - .5) * 1.; float ba = .085 + .10 * smoothstep(.10, .45, abs(x + .05)); vec2 o = p - vec2(x, ba); float le = .035 + .06 * h1(i + 4.); L(vec3(.055, .03, .07), F(abs(o.x - .35 * (h1(i + 8.) - .5) * o.y * o.y * 22.) - .0024 * (1. - o.y / le)) * step(o.y, le) * step(-.03, o.y), .9) }
}
void glassStorm(vec2 p) {
  col = ramp(p.y, vec3(.80, .46, .24), vec3(.95, .65, .36), vec3(.70, .42, .28), vec3(.30, .17, .19)); dep = .05; vec2 s = p - vec2(-.03, .60); float r = length(s), a = atan(s.y, s.x); for (float i = 0.; i < 5.; i++) { float sp = a + log(r + .03) * (2.4 + i * .1) + i * 1.25; float f = fbm(vec2(cos(sp), sin(sp)) * (1.6 + i * .45) + vec2(i * 3., log(r + .04) * 2.2)); float m = smoothstep(.42, .72, f); L(mix(vec3(.99, .76, .46), vec3(.36, .16, .14), h1(i + 2.) * .6 + .4 * f), m * .62, .1 + .12 * i + .1 * f) }
  L(vec3(1., .93, .74), glow(r - .02, .045) * .95, .1) col += vec3(1., .72, .4) * .35 * glow(r, .13);
  for (float i = 0.; i < 70.; i++) { float an = h1(i) * 6.283, d = .08 + .52 * h1(i + 30.); vec2 o = s - d * vec2(cos(an), sin(an)); o = rot(-an - 1.9) * o; float z = (.004 + .013 * h1(i + 7.)) * (.35 + d * 1.6); float sh = max(abs(o.x) * .45 + abs(o.y) * 1.15 - z, o.y - z * .6 * h1(i + 5.)); vec3 g = mix(vec3(.62, .93, .90), vec3(1., .98, .9), h1(i + 11.)); L(g * (.65 + .5 * step(0., o.x - o.y)), F(sh) * .92, .6 + .4 * h1(i)) }
  dune(p, .14, .040, 5., 1.9, vec3(.66, .34, .20), vec3(.28, .11, .12), .7); for (float i = 0.; i < 3.; i++) { float x = -.075 + i * .068; float X = x * 5. + 1.9; vec2 q = rot(-.18) * (p - vec2(x, .14 + .04 * (sin(X) + .35 * sin(X * 2.3 + 1.9)) - .006)) / (i == 1. ? .92 : .8); float man = min(length(q - vec2(.004, .098)) - .0135, max(abs(q.x + .10 * q.y * q.y * 3. * step(q.x, 0.)) - .024 + q.y * .14, max(q.y - .088, -q.y))); float cape = max(abs(q.y - .062 + .16 * q.x + .006 * sin(q.x * 90.)) - .016 * smoothstep(-.10, -.01, q.x), max(q.x, -.085 - q.x)); L(vec3(.16, .055, .07), F(min(man, cape) * .85), .95) } dune(p, .025, .035, 4., 4.2, vec3(.42, .19, .15), vec3(.17, .06, .09), .9); L(vec3(1., .78, .5), smoothstep(.55, .85, fbm(vec2(p.x * 2. - 3., p.y * 11. + p.x * 3.))) * .32 * smoothstep(.4, .05, p.y), .8)
}
void canyon(vec2 p) {
  col = ramp(p.y, vec3(1., .86, .58), vec3(1., .90, .70), vec3(.62, .84, .88), vec3(.22, .52, .70)); dep = .02; float su = length(p - vec2(.01, .60)); L(vec3(1., .99, .9), F(su - .030), .1) col += vec3(1., .75, .4) * .4 * glow(su, .10);
  for (float i = 0.; i < 6.; i++) { float t = i / 5., op = mix(.055, .335, t * t * .85 + .15 * t), top = 1.3; float wob = .055 * sin(p.y * (8. + i) + i * 2.1) + .05 * (fbm(vec2(p.y * 5. + i * 7., i)) - .5) + .012 * sin(p.y * 60. + i); float left = p.x + op + wob, right = op + .02 * i - p.x + wob * .8 - .02; float st = p.y * 34. + 3. * fbm(vec2(p.x * 3. + i, p.y * 5.)) + i; float la = .5 + .5 * sin(st) * .7 + .3 * (n(vec2(1., st * 1.4)) - .5); vec3 near_ = mix(vec3(.42, .10, .12), vec3(.86, .34, .18), la), far_ = mix(vec3(.96, .62, .38), vec3(1., .80, .54), la); vec3 k = mix(far_, near_ * (1. - .55 * t * t), smoothstep(0., .8, t)); float ed = 1.; if (p.y < top) { float cl = smoothstep(-.05, 0., left) ; L(k + vec3(1., .66, .34) * .5 * smoothstep(-.030, 0., left) * (1. - t * .7), F(left), .2 + .15 * i + .06 * la) L(k * .72 + vec3(1., .55, .3) * .22 * smoothstep(-.02, 0., right) * (1. - t), F(right), .2 + .15 * i + .06 * la) } }
  float g = p.y - .13 + .24 * abs(p.x) * -.35; vec3 fl = mix(vec3(.98, .72, .44), vec3(.44, .15, .13), smoothstep(.12, 0., p.y) * .8 + smoothstep(.05, .28, abs(p.x)) * .5); L(fl * (.9 + .2 * fbm(p * vec2(8., 60.))), F(g), .7) for (float i = 0.; i < 3.; i++) { camel(p - vec2(-.055 + i * .062, .108 - i * .008), .062 + i * .006, vec3(.24, .06, .08)); L(vec3(.35, .10, .10), F(box((p - vec2(-.03 + i * .062, .104 - i * .008)) * vec2(1., 5.), vec2(.030, .006)) - .006) * .5, .7) }
  col += vec3(1., .80, .5) * .22 * smoothstep(.16, .0, abs(p.x - .01 + (p.y - .6) * .12)) * smoothstep(.05, .6, p.y) * smoothstep(1., .6, p.y); for (float i = 0.; i < 5.; i++) { vec2 b = p - vec2(-.05 + i * .035 + .01 * sin(i * 5.), .80 + .028 * sin(i * 2.)); float bi = abs(b.y - .45 * abs(b.x) + 14. * b.x * b.x) - .0016; L(vec3(.18, .10, .16), F(max(bi, abs(b.x) - .013)), .5) }
}
void twoSuns(vec2 p) {
  col = mix(ramp((p.y - .3) / .7, vec3(1., .84, .60), vec3(.98, .58, .50), vec3(.68, .34, .52), vec3(.27, .20, .46)), ramp((p.y - .3) / .7, vec3(.45, .55, .62), vec3(.18, .28, .45), vec3(.08, .13, .30), vec3(.03, .05, .16)), V); dep = .04; float c = fbm(vec2(p.x * 1.6 + 2., p.y * 13.)); col = mix(col, mix(vec3(1., .80, .68), vec3(.30, .42, .55), V), smoothstep(.52, .8, c) * .45); col += V * stars(p, 1.2) * smoothstep(.5, .8, p.y);
  float a = length(p - vec2(-.13, .74)) - .078, b = length(p - vec2(.115, .635)) - .038; col += mix(vec3(1., .6, .35), vec3(.5, .7, .9), V) * (.4 * glow(a, .09) + .3 * glow(b, .06)); L(mix(vec3(1., .96, .80), vec3(.86, .93, .96), V), F(a), .15) L(mix(vec3(1., .74, .52), vec3(.70, .86, .92), V), F(b), .15)
  for (float k = 0.; k < 3.; k++) for (float i = 0.; i < 9.; i++) { float s = i + k * 20., x = (i - 4.) * .088 + (h1(s) - .5) * .05, w = .017 + .020 * h1(s + 3.), hi = (.10 + .27 * pow(h1(s + 6.), 1.6)) * (1.15 - abs(x) * 1.5) * (1. - k * .22); vec2 q = p - vec2(x, .315 - k * .012); vec3 far_ = mix(vec3(.96, .60, .50), vec3(.24, .34, .48), V), ne = mix(vec3(.45, .15, .22), vec3(.05, .07, .16), V); vec3 cc = mix(far_, ne, k / 2.); float t = taper(q, hi, w, w * .82), ty = h1(s + 9.); float cap = ty < .5 ? max(length((q - vec2(0., hi)) * vec2(1., .82)) - w * 1.05, hi - q.y) : max(abs(q.x) - w * 1.12 * (1. - (q.y - hi) / (w * 3.2)), max(hi - q.y, q.y - hi - w * 3.2)); cap = min(cap, max(abs(q.x) - .0012, max(hi - q.y, q.y - hi - w * (ty < .5 ? 2. : 4.)))); float li = smoothstep(w, -w, q.x); L(cc * mix(.72, 1.18, li), F(min(t, cap)), .3 + k * .15) vec2 g = vec2(fract(q.x / .0125) - .5, fract(q.y / .026) - .5); if (h(floor(vec2(q.x / .0125, q.y / .026)) + s) > .60) L(mix(vec3(1., .90, .62), vec3(1., .80, .42), V), F((box(g, vec2(.18, .24))) * .013) * F(t + .004) * mix(.45, 1., V), .3 + k * .15) }
  L(mix(vec3(1., .82, .62), vec3(.40, .52, .60), V), smoothstep(.055, .0, abs(p.y - .315)) * .72, .35) vec3 d = mix(vec3(1., .68, .42), vec3(.24, .32, .44), V), e = mix(vec3(.55, .20, .22), vec3(.05, .08, .16), V); dune(p, .245, .022, 5.4, 2.2, d, e, .6); dune(p, .125, .045, 4.3, 5.1, d * .85, e * .8, .75);
  float X = -.05 * 4.3 + 5.1; vec2 at = vec2(-.05, .125 + .045 * (sin(X) + .35 * sin(X * 2.3 + 5.1)) - .006); camel(p - at, .105, mix(vec3(.20, .05, .09), vec3(.015, .02, .06), V)); dune(p, .0, .035, 6.1, 1., d * .6, e * .6, .9);
}
/** What they carried all the way: the legendary card. */
void amber(vec2 p) {
  col = mix(vec3(.10, .035, .02), vec3(.22, .08, .03), smoothstep(.8, .1, length(p - vec2(0., .5)))); dep = .04; for (float i = 0.; i < 46.; i++) { vec2 o = vec2((h1(i) - .5) * .8, h1(i + 9.)); col += vec3(1., .55, .18) * .20 * h1(i + 3.) * glow(length(p - o) - .002, .006 + .014 * h1(i + 5.)); }
  vec2 q = p - vec2(0., .50); float a = atan(q.y, q.x), r = length(q * vec2(1.22, 1.)); float R0 = .345 * (.93 + .06 * sin(a * 2. + .6) + .04 * sin(a * 3. + 2.) + .015 * sin(a * 7.)); float d = r - R0; col += vec3(1., .48, .12) * (.40 * glow(d, .05) + .22 * glow(d, .16));
  if (d < .004) { float z = sqrt(max(0., 1. - (r * r) / (R0 * R0))); vec2 u = q * 4.2 + .9 * vec2(fbm(q * 5. + V * 2.), fbm(q * 5. + 9.)); float f = fbm(u), k = ridge(u * 1.1 + 4.); vec3 deep = mix(vec3(.45, .11, .015), vec3(.20, .22, .03), V * .7), mid = mix(vec3(.96, .45, .06), vec3(.70, .72, .16), V * .7), hi = vec3(1., .86, .40); vec3 g = mix(deep, mid, smoothstep(.0, .75, z + (f - .5) * .7)); g = mix(g, hi, smoothstep(.55, .85, f * .8 + .35 * smoothstep(.35, -.25, length(q - vec2(.07, -.13))))); g += vec3(1., .7, .25) * pow(smoothstep(.72, .95, k), 2.) * .7; L(g, F(d), .3 + .6 * z)
    for (float i = 0.; i < 18.; i++) { vec2 b = vec2((h1(i + 2.) - .5) * .40, (h1(i + 21.) - .5) * .5); float s = .004 + .008 * h1(i + 6.); float l = length(q - b) - s; if (length(b * vec2(1.22, 1.)) < R0 - .04) { col += vec3(1., .85, .5) * F(abs(l) - .0011) * .55; col += vec3(1.) * F(length(q - b - s * vec2(-.3, .4)) - s * .2) * .7; } }
    vec2 w = rot(-.42) * (q - vec2(-.005, .005)); float x = abs(w.x); vec3 ink = vec3(.10, .025, .015); for (float i = 0.; i < 3.; i++) { vec2 k0 = vec2(.045, .045 - i * .050), k1 = vec2(.105 + .008 * i, .075 - i * .070), k2 = vec2(.128 + .010 * i, .125 - i * .135); vec2 s = vec2(x, w.y); L(ink, F(min(seg(s, k0, k1) - .0065, seg(s, k1, k2) - .0045)), .75) } float bo = length(vec2(w.x * 1.42, w.y + .035)) - .108, pr = length(vec2(w.x * 1.10, (w.y - .072) * 1.45)) - .062, he = length(vec2(w.x, w.y - .128)) - .029; vec2 sx = vec2(x, w.y); L(ink, F(seg(sx, vec2(.012, .145), vec2(.040, .185)) - .0032), .75) L(ink, F(length(sx - vec2(.043, .19)) - .0085), .75)
    vec3 sheen = .5 + .5 * cos(6.283 * (w.y * 2.3 + x * 1.6 + V * .4 + vec3(.0, .30, .55))); float body = min(bo, min(pr, he)); float le = pow(clamp(1. - length((w - vec2(-.028, .0)) * vec2(1.9, 1.)) / .11, 0., 1.), 1.5); L(mix(ink, mix(vec3(.10, .42, .36), sheen, .5), .62) * (.45 + 1.1 * le), F(body), .95) L(ink * .7, F(min(max(x - .0016, w.y - .035), abs(length(vec2(w.x * 1.10, (w.y - .072) * 1.45)) - .062) - .0022)) * F(body), .9) for (float i = 1.; i < 5.; i++) L(ink, F(max(abs(x - i * .0145 * sqrt(max(0., 1. - pow((w.y + .035) / .108, 2.)))) - .0008, w.y - .03)) * F(bo) * .7, .9) col += vec3(.9, 1., .9) * F(body) * pow(le, 5.) * .8;
    L(vec3(1., .97, .86), smoothstep(.020, .0, abs(length((q - vec2(.03, -.02)) * vec2(1.22, 1.)) - .285)) * smoothstep(.0, .5, dot(normalize(q), vec2(-.62, .78)) - .45) * .85, 1.) col += vec3(1., .6, .2) * .8 * pow(1. - z, 3.) * smoothstep(-.2, .9, dot(normalize(q), vec2(.5, -.8))); }
}
void paint(vec2 p) {
  if (S == 0) lamp(p); else if (S == 1) lowWater(p); else if (S == 2) fogSignal(p); else if (S == 3) drowned(p); else if (S == 4) stairs(p); else if (S == 5) blackRock(p); else if (S == 6) wreckers(p); else if (S == 7) lightsOut(p); else if (S == 8) greatLens(p);
  else if (S == 9) arrival(p); else if (S == 10) darkSide(p); else if (S == 11) greenhouse(p); else if (S == 12) ringRoad(p); else if (S == 13) redShift(p); else if (S == 14) kestrel(p);
  else if (S == 15) firstDune(p); else if (S == 16) theWell(p); else if (S == 17) glassStorm(p); else if (S == 18) canyon(p); else if (S == 19) twoSuns(p); else amber(p);
}
void main() {
  vec3 sum = vec3(0); float z = 0.;
  for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) { vec2 at = (gl_FragCoord.xy + (vec2(i, j) - .5) * .5) / R.y; at.x -= .5 * R.x / R.y; dep = 0.; col = vec3(0); paint(at); sum += clamp(col, 0., 1.); z += dep; }
  sum /= 4.; sum += (h(gl_FragCoord.xy * .37) - .5) * .028;
  result = vec4(DEPTH == 1 ? vec3(z / 4.) : sum, 1.);
}
