import { cloudy, whole } from '../../coastal/effects/coarse';

/** Every one paints colour that is multiplied by how much of it there is, so light can be said by leaving that at nothing. */
const head = `#version 300 es
precision highp float; precision highp int;
`;
const place = `uniform vec2 screen; vec4 spot(vec2 p) { return vec4((p / screen * 2. - 1.) * vec2(1., -1.), 0., 1.); }
vec2 corner() { return vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; }
`;
const tools = `
float hash1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y); }
float rounded(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_ + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
`;

/** Light from over the screen, in shafts through haze, worked out in few points. */
export const light = { vertex: whole, names: ['screen', 'lamps', 'inks', 'many', 'time', 'much', 'hand'], fragment: `${head}
in vec2 at; uniform vec2 screen; uniform vec4 lamps[9]; uniform vec3 inks[9]; uniform int many; uniform float time, much; uniform vec4 hand; out vec4 colour;
${cloudy}
void main() {
  vec2 p = vec2(at.x, 1. - at.y) * screen; vec3 all = vec3(0.);
  float haze = .55 + .9 * cloud(p / 420. + vec2(time * .025, -time * .012), 3);
  for (int i = 0; i < many; i++) {
    vec2 to = p - lamps[i].xy; float far = length(to), turn = atan(to.x, to.y), n = float(i) * 7.3;
    float rays = noise(vec2(turn * 7. + n, time * .06)) * .65 + noise(vec2(turn * 19. - n, time * -.09)) * .35;
    rays = smoothstep(.36, .82, rays);
    float reach = lamps[i].z, glow = exp(-3.1 * far / reach), shaft = rays * exp(-1.5 * far / reach) * smoothstep(1.35, .5, abs(turn));
    all += inks[i] * (glow * .95 + shaft * .8 * haze) * mix(.8, 1.15, haze) * lamps[i].w;
  }
  all += inks[0] * hand.w * .42 * exp(-5. * length(p - hand.xy) / hand.z) * haze;
  all = (1. - exp(-1.5 * all)) * much;
  // The page dims a little away from it, and the light has something to stand out from.
  colour = vec4(all, much * mix(.04, .52, smoothstep(0., 1., p.y / screen.y)) * (1. - .5 * max(all.r, max(all.g, all.b))));
}` };

/** Dust that is only seen where the light falls on it. */
export const dust = { names: ['screen', 'time', 'ink', 'much', 'wind'], vertex: `${head}${place}
uniform float time, much, wind; out vec2 at; flat out float bright;
float r(float n) { return fract(sin(n * 91.7 + float(gl_InstanceID) * 47.13) * 43758.5453); }
void main() {
  float deep = r(1.), speed = mix(5., 16., deep);
  vec2 p = vec2(r(2.) * (screen.x + 60.) + (time * wind * mix(.12, .4, deep)) + 26. * sin(time * .23 + r(4.) * 6.3), r(3.) * (screen.y + 60.) + time * speed + 18. * sin(time * .31 + r(5.) * 6.3));
  p = mod(p, screen + 60.) - 30.;
  float size = mix(1., 2.6, deep * deep) + (deep > .93 ? 5. : 0.);
  bright = much * mix(.9, .1, smoothstep(0., .85, p.y / screen.y)) * (.25 + .75 * pow(.5 + .5 * sin(time * mix(.5, 1.6, r(6.)) + r(7.) * 6.3), 3.)) * (deep > .93 ? .22 : .85);
  at = corner(); gl_Position = spot(p + at * size);
}`, fragment: `${head}
in vec2 at; flat in float bright; uniform vec3 ink; out vec4 colour;
void main() { float d = length(at); colour = vec4(mix(ink, vec3(1.), .35) * bright * smoothstep(1., .1, d), 0.); }` };

/** Light on the edges of a thing, from the lamps and from the hand, and a little of it on the face. */
export const rim = { names: ['screen', 'lamps', 'inks', 'many', 'much', 'hand'], vertex: `${head}${place}
layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 p; flat out vec4 box; flat out vec2 more;
void main() { box = a; more = b.xy; p = a.xy + corner() * (a.zw + 1.); gl_Position = spot(p); }`, fragment: `${head}
in vec2 p; flat in vec4 box; flat in vec2 more; uniform vec4 lamps[9]; uniform vec3 inks[9]; uniform int many; uniform float much; uniform vec4 hand; out vec4 colour;
${tools}
vec3 shine(vec2 q, vec2 n, float edge, float face, vec2 from, float reach, vec3 ink) {
  vec2 to = from - p; float far = length(to), facing = max(0., dot(n, to / max(far, 1.)));
  return ink * exp(-2.2 * far / reach) * (edge * facing * facing * 1.5 + face * (.35 + .65 * facing));
}
void main() {
  vec2 q = p - box.xy; float d = rounded(q, box.zw, more.x);
  vec2 n = normalize(vec2(rounded(q + vec2(.5, 0), box.zw, more.x) - rounded(q - vec2(.5, 0), box.zw, more.x), rounded(q + vec2(0, .5), box.zw, more.x) - rounded(q - vec2(0, .5), box.zw, more.x)) + 1e-4);
  float in_ = clamp(.5 - d, 0., 1.), edge = in_ * exp(d / 1.1), face = in_ * .16 * exp(d / 26.);
  vec3 all = vec3(0.);
  for (int i = 0; i < many; i++) all += shine(q, n, edge, face, lamps[i].xy, lamps[i].z * 1.5, inks[i]) * lamps[i].w;
  all += shine(q, n, edge, face, hand.xy, hand.z, mix(inks[0], vec3(1.), .3)) * hand.w * 1.4;
  colour = vec4(all * much * more.y, 0.);
}` };

/** Leaves and paper. Each is a small sheet that bends and turns in space, and is lit for how it stands. */
export const sheet = { names: ['screen', 'shapes', 'shadow'], vertex: `${head}${place}
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec4 d;
uniform float shadow; out vec2 uv; out vec3 normal; flat out vec4 ink; flat out vec4 more;
mat3 turned(float x, float y, float z) { float a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z); return mat3(e, f, 0, -f, e, 0, 0, 0, 1) * mat3(c, 0, -d, 0, 1, 0, d, 0, c) * mat3(1, 0, 0, 0, a, b, 0, -b, a); }
void main() {
  // Ten along and two across, as triangles.
  int cell = gl_VertexID / 6, k = gl_VertexID % 6; ivec2 at = ivec2(cell % 10, cell / 10) + ivec2(k == 1 || k == 2 || k == 4, k == 2 || k == 4 || k == 5);
  uv = vec2(at) / vec2(5., 1.) - 1.;
  float curl = b.w; vec3 p, n;
  if (a.w < .2) { float w = uv.x * curl; p = vec3(uv.x, uv.y * a.w + .16 * sin(w), .16 * cos(w)); n = normalize(vec3(-.2, cos(w), sin(w))); }
  else {
    float bend = abs(curl) < .02 ? .02 : curl, w = uv.x * bend; p = vec3(sin(w) / bend, uv.y * a.w, (1. - cos(w)) / bend + .3 * abs(uv.y) * a.w * abs(curl));
    n = normalize(vec3(-sin(w), -.3 * sign(uv.y) * abs(curl), cos(w)));
  }
  mat3 m = turned(b.x, b.y, b.z); p = m * p; normal = m * n;
  ink = c; more = d;
  vec2 to = a.xy + p.xy * a.z * (1. + .16 * p.z);
  if (shadow > 0.) to += vec2(.22, .5) * d.w + p.z * vec2(1., 2.);
  gl_Position = spot(to);
}`, fragment: `${head}precision highp sampler2DArray;
in vec2 uv; in vec3 normal; flat in vec4 ink; flat in vec4 more; uniform sampler2DArray shapes; uniform float shadow; out vec4 colour;
void main() {
  vec4 s = texture(shapes, vec3(uv * .5 + .5, more.x), more.y + shadow * 3.5);
  if (s.a < .01) discard;
  if (shadow > 0.) { colour = vec4(0., 0., 0., s.a * ink.a * shadow); return; }
  vec2 of = s.rg / s.a; vec3 n = normalize(normal), l = normalize(vec3(-.35, -.75, .62)); float side = n.z < 0. ? -1. : 1.; n *= side;
  float lit = max(0., dot(n, l)), through = max(0., -dot(n, l));
  vec3 base;
  if (more.x < 3.5) {
    base = ink.rgb * mix(.42, 1.15, of.r);
    base = mix(base, ink.rgb * vec3(.82, .5, .34), smoothstep(.35, 1., of.g) * .75);
    // Paler behind, and light comes through.
    if (side < 0.) base = mix(base, vec3(dot(base, vec3(.35, .5, .15))) * vec3(1.1, .95, .75), .35);
    base = base * (.34 + .82 * lit) + ink.rgb * .4 * through + vec3(1., .9, .75) * .16 * pow(lit, 8.);
  } else {
    float gleam = pow(max(0., reflect(-l, n).z), 26.);
    base = ink.rgb * (side < 0. ? .72 : 1.) * (.42 + .72 * lit) + mix(ink.rgb, vec3(1.), .75) * gleam * 1.1;
  }
  colour = vec4(min(base, 1.) * s.a, s.a) * ink.a;
}` };

/** Snow in the air that was brushed off. */
export const speck = { names: ['screen'], vertex: `${head}${place}layout(location=0) in vec4 a; out vec2 at; flat out float much; void main() { at = corner(); much = a.w; gl_Position = spot(a.xy + at * a.z * 1.6); }`,
  fragment: `${head}in vec2 at; flat in float much; out vec4 colour; void main() { colour = vec4(.94, .97, 1., 1.) * smoothstep(1., .25, length(at)) * much; }` };

/** The wire: two strands round each other. */
export const wire = { names: ['screen', 'much'], vertex: `${head}${place}
layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 at; flat out vec4 more;
void main() { vec2 way = a.zw - a.xy; float far = length(way) + 1e-3; way /= far; vec2 c = corner(); at = vec2(b.x + (c.x * .5 + .5) * far, c.y * (b.y + 1.)); more = b; gl_Position = spot(mix(a.xy, a.zw, c.x * .5 + .5) + way * c.x * .4 + vec2(-way.y, way.x) * at.y); }`, fragment: `${head}
in vec2 at; flat in vec4 more; uniform float much; out vec4 colour;
void main() {
  float r = more.y, there = clamp(r + .5 - abs(at.y), 0., 1.), round_ = sqrt(max(0., 1. - at.y * at.y / (r * r + .01)));
  float twist = .5 + .5 * sin(at.x * 1.5 + at.y * 2.2);
  vec3 c = vec3(.07, .15, .11) * (.55 + 1.1 * twist) + vec3(.22, .27, .25) * twist * smoothstep(.2, -1., at.y / r) * round_;
  colour = vec4(c, 1.) * there * much;
}` };

/** A bulb on its cap, and all the light round it. */
export const bulb = { names: ['screen', 'much'], vertex: `${head}${place}
layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 at; flat out vec4 ink;
const float WIDE = 9.; void main() { vec2 c = corner() * WIDE; at = vec2(c.x, c.y); ink = b; float s = sin(a.w), k = cos(a.w); gl_Position = spot(a.xy + mat2(k, s, -s, k) * (vec2(0., 1.) + c) * a.z); }`, fragment: `${head}
in vec2 at; flat in vec4 ink; uniform float much; out vec4 colour;
void main() {
  // The cap is from -1.5 to -.7 down, the glass from there to 1.4.
  float lit = ink.a, d = length(at * vec2(1., .86) - vec2(0., .15)), px = fwidth(at.y);
  vec3 c = ink.rgb * lit * (.62 * exp(-1.35 * max(0., d - .5)) + .1 * exp(-.5 * d)) * smoothstep(9., 5., length(at)); float a = 0.;
  float t = clamp((at.y + .8) / 2.2, 0., 1.), w = 1.32 * pow(t, .42) * pow(1. - t, .56) + .001, x = at.x / w;
  float glass = smoothstep(px, -px, abs(at.x) - w) * step(-.8, at.y) * step(at.y, 1.4);
  if (glass > 0.) {
    float z = sqrt(max(0., 1. - x * x));
    float hot = exp(-3.2 * x * x - 5. * (t - .45) * (t - .45));
    vec3 body = ink.rgb * mix(.16, .34, z) + ink.rgb * lit * (.55 + .75 * z) + vec3(1., .96, .86) * lit * hot * .95;
    body += vec3(1.) * (.55 * smoothstep(.2, .02, length(vec2((x + .48) * .7, (t - .34) * 1.5))) + .16 * smoothstep(.12, 0., abs(x - .72)) * z);
    c = mix(c, min(body, 1.), glass); a = glass;
  }
  float cap = smoothstep(px, -px, max(abs(at.x) - .44, abs(at.y + 1.05) - .42));
  if (cap > 0.) { float z = sqrt(max(0., 1. - at.x * at.x / .2)); vec3 body = vec3(.1, .17, .13) * (.6 + .9 * z) + vec3(.35, .4, .36) * pow(z, 6.) * .5 * (.6 + .4 * sin(at.y * 22.)) + ink.rgb * lit * .3 * smoothstep(-1.3, -.65, at.y); c = mix(c, body, cap); a = max(a, cap); }
  colour = vec4(c, a) * much;
}` };

const onThing = `${head}${place}uniform vec4 box; uniform float grows; out vec2 p; void main() { p = (corner() * .5 + .5) * (box.zw + 2. * grows) - grows; gl_Position = spot(box.xy + p); }`;

/** Ice on one thing, out of the picture in `ferns.ts`. */
export const ice = { vertex: onThing, names: ['screen', 'box', 'grows', 'corner_', 'ferns', 'heat', 'texel', 'grown', 'much', 'hand', 'time', 'flip', 'seed'], fragment: `${head}
in vec2 p; uniform vec4 box; uniform float corner_, grown, much, time, seed; uniform sampler2D ferns, heat; uniform vec2 texel, flip; uniform vec4 hand; out vec4 colour;
${tools}
float melted;
float high(vec2 uv) {
  vec4 s = texture(ferns, uv); float when = s.a > .01 ? s.r / s.a : 1.;
  return s.a * smoothstep(grown + .03, grown - .1, when);
}
void main() {
  float d = rounded(p - box.zw * .5, box.zw * .5, corner_), in_ = clamp(.5 - d, 0., 1.);
  if (in_ <= 0.) discard;
  vec2 uv = p / box.zw, at = mix(uv, 1. - uv, flip), way = 1. - 2. * flip;
  float h = high(at), hx = high(at + vec2(texel.x, 0.) * way), hy = high(at + vec2(0., texel.y) * way);
  // Between the ferns the glass is only breathed on.
  float grain = soft(p * 1.1 + seed) * .6 + soft(p * .32 - seed) * .4, wave = soft(p / 26. + seed * 3.);
  float reach = min(150., .62 * min(box.z, box.w)) * grown, breath = smoothstep(reach * (.35 + .8 * wave), 0., -d) * (.3 + .5 * grain);
  float warm = texture(heat, uv).r + (grain - .5) * .22 * step(.02, texture(heat, uv).r), left = 1. - smoothstep(.12, .42, warm);
  float rim = smoothstep(.05, .2, warm) * smoothstep(.42, .24, warm) * smoothstep(.05, .4, h + breath);
  float ice = (h * .95 + breath * .4) * left;
  vec3 n = normalize(vec3((h - hx) * 2.4 + (grain - .5) * .35, (h - hy) * 2.4, 1.));
  vec2 to = hand.xy - box.xy - p; float near = hand.w * exp(-length(to) / 190.);
  vec3 l = normalize(vec3(-.45, -.7, .55)), k = normalize(vec3(to, 60.));
  float lit = max(0., dot(n, l)), warmLit = max(0., dot(n, k)) * near;
  vec3 c = vec3(.78, .89, 1.) * (.42 + .9 * lit) + vec3(1.) * pow(lit, 9.) * .5 + vec3(.95, .98, 1.) * warmLit * .55;
  // A crystal here and there catches the light, another one as soon as anything moves.
  vec2 cell = floor(p / 1.6); float r = hash1(cell + seed), glint = step(.984, r) * pow(.5 + .5 * sin(r * 900. + time * .7 + (hand.x + hand.y) * .03), 14.) * smoothstep(.15, .6, ice);
  float a = clamp(ice * .92, 0., .94);
  // Where it melts there is a bead of water at the rim.
  a = max(a, rim * .3 * step(.02, grown)); c = mix(c, vec3(.75, .87, 1.) * (.5 + .8 * lit), rim * .5);
  colour = vec4(min(c, 1.) * a + glint, a) * in_ * much;
}` };

/** Drops. Each one is a lens: what it stands on is seen in it upside down. */
export const drop = { names: ['screen', 'box', 'corner_', 'art', 'much', 'arted'], vertex: `${head}${place}
layout(location=0) in vec4 a; uniform vec4 box; out vec2 at; out vec2 p; flat out vec4 bead;
void main() { bead = a; at = corner() * 1.7; p = a.xy + at * a.z * vec2(1., a.w); gl_Position = spot(box.xy + p); }`, fragment: `${head}
in vec2 at; in vec2 p; flat in vec4 bead; uniform vec4 box; uniform float corner_, much, arted; uniform sampler2D art; out vec4 colour;
${tools}
void main() {
  float in_ = clamp(.5 - rounded(p - box.zw * .5, box.zw * .5, corner_), 0., 1.); if (in_ <= 0.) discard;
  float n = hash1(bead.xy), turn = atan(at.y, at.x), out_ = 1. + .07 * sin(turn * 2. + n * 40.) + .05 * sin(turn * 3. - n * 70.);
  vec2 q = at / out_; q.x *= 1. + .28 * max(0., bead.w - 1.) * clamp(-q.y, 0., 1.); float d = length(q), px = fwidth(d);
  float there = smoothstep(1. + px, 1. - px, d);
  // Its shadow, a little down to the right.
  float shade = .38 * smoothstep(1.35, .75, length(at - vec2(.12, .3))) * smoothstep(.8, 2.4, bead.z);
  float z = sqrt(max(0., 1. - d * d)); vec3 k = vec3(q, z);
  vec2 uv = (bead.xy - q * (9. + bead.z * 7.) * (.55 + .45 * d)) / box.zw;
  vec3 seen = mix(mix(vec3(.62, .72, .8), vec3(.1, .13, .17), smoothstep(-.7, .8, -q.y)), texture(art, clamp(uv, .02, .98)).rgb * 1.12, arted);
  // Dark where the light comes in, bright where it gathers.
  vec3 c = seen * mix(.38, 1.3, smoothstep(-1., .85, q.y * .85 + q.x * .3)) * mix(1., .5, smoothstep(.72, 1., d));
  c += vec3(.9, .96, 1.) * .5 * smoothstep(.5, .95, d) * smoothstep(1., .82, d) * smoothstep(.25, .95, dot(normalize(q + 1e-4), vec2(.35, .93)));
  c += vec3(1.) * smoothstep(.27, .1, length((q - vec2(-.36, -.44)) * vec2(1., 1.35))) * smoothstep(.7, 1.8, bead.z) + vec3(1.) * .35 * smoothstep(.12, .02, length(q - vec2(-.02, -.62)));
  float a = there * mix(.72, .97, smoothstep(1., 2.6, bead.z));
  colour = vec4(min(c, 1.) * a, a + shade * (1. - there)) * in_ * much;
}` };

/** Snow that lies on one thing. How high it is comes from a row of numbers. */
export const drift = { vertex: onThing, names: ['screen', 'box', 'grows', 'corner_', 'heights', 'row', 'much', 'time', 'seed', 'hand', 'glow'], fragment: `${head}precision highp sampler2D;
in vec2 p; uniform vec4 box; uniform float corner_, much, time, seed; uniform sampler2D heights; uniform int row; uniform vec4 hand, glow; out vec4 colour;
${tools}
float high(float x) { float at = clamp(x / box.z, 0., 1.) * 127.; int i = int(at); return mix(texelFetch(heights, ivec2(i, row), 0).r, texelFetch(heights, ivec2(min(i + 1, 127), row), 0).r, fract(at)); }
float down(float x) { float near = min(x, box.z - x), r = corner_; if (near >= r) return 0.; float off = r - max(near, 0.); return r - sqrt(max(0., r * r - off * off)); }
void main() {
  float x = clamp(p.x, 0., box.z), h = high(x), base = down(x); if (h < .3) discard;
  float slope = (high(x + 3.) - high(x - 3.)) / 6. - (down(x + 1.) - down(x - 1.)) * .5, top = base - h - (soft(vec2(p.x * .9, seed)) - .5) * .9;
  float lip = min(6., h * .34) * (.25 + 1.1 * soft(vec2(p.x / 11., seed * 3.)));
  float out_ = max(0., abs(p.x - box.z * .5) - box.z * .5); lip -= out_ * 2.; top += out_ * out_ * .8;
  float under = base + lip, there = smoothstep(-.6, .6, (p.y - top) / sqrt(1. + slope * slope)) * smoothstep(.6, -.6, p.y - under);
  float deep = clamp((p.y - top) / (h + lip), 0., 1.), body = smoothstep(under - 4.5, under, p.y);
  vec3 n = normalize(vec3(-slope * (1. - deep), -(1. - deep) * 1.1 + body * .7, .55 + deep * .5)), l = normalize(vec3(-.45, -.8, .42));
  float grain = soft(p * 1.4 + seed), lit = max(0., dot(n, l));
  vec3 c = mix(vec3(.5, .61, .82), vec3(1., 1., .99), clamp(.18 + .95 * lit + (grain - .5) * .12, 0., 1.));
  // Light goes into it a little way, so the crest glows.
  c += vec3(.1, .12, .16) * exp(-(p.y - top) / 3.);
  vec2 to = hand.xy - box.xy - p; c += vec3(.12) * hand.w * exp(-length(to) / 120.) * max(0., dot(n, normalize(vec3(to, 40.))));
  c = mix(c, c * mix(vec3(1.), glow.rgb, .5) * 1.12, glow.a * lit);
  float r = hash1(floor(p / 1.3) + seed), glint = step(.982, r) * pow(.5 + .5 * sin(r * 1300. + time * .8 + (hand.x + hand.y) * .035), 18.);
  // What it stands on is in its shadow.
  float shade = .42 * exp(-max(0., p.y - under) / 6.) * step(under, p.y) * smoothstep(0., 8., h) * clamp(.5 - rounded(p - box.zw * .5, box.zw * .5, corner_), 0., 1.);
  colour = (vec4(min(c + glint, 1.) * there, there) + vec4(0., 0., 0., shade * (1. - there))) * much;
}` };
