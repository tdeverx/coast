import type { Look } from '../engine/look';

/** How snow is painted: crystals that glint, grains, and drifts lit from above with light in their crests. */
export const look: Look = {
  dust: [0.9, 0.95, 1],
  piece: `float line(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
vec4 piece() {
  float one_ = px / r;
  if (r > 2.) {
    // A crystal turns in space too, so it is narrow now and then. Smeared along its way when it is fast.
    vec2 q = vec2(at.x, sign(at.y) * max(0., abs(at.y) - long_)) / r; float k = cos(turn), s = sin(turn), d0 = length(q); q = mat2(k, s, -s, k) * q; vec2 p = vec2(q.x, q.y / mix(.3, 1., abs(tilt))); float d = length(p);
    // Six arms the same, each with branches of its own length: no two crystals look alike.
    float around = atan(p.y, p.x), arm = floor(around / 1.0472 + .5), a = around - arm * 1.0472; vec2 f = d * vec2(cos(a), abs(sin(a)));
    float first = .22 + .2 * fract(seed * 7.1), second = .5 + .18 * fract(seed * 3.7), wide = max(.055, .6 * one_) + .04 * fract(seed * 5.3);
    // Arms get thinner to their ends, as if they had melted a little.
    float g = line(f, vec2(0.), vec2(.96, 0.)) + .03 * f.x;
    g = min(g, line(f, vec2(first, 0.), vec2(first + .2, .2 + .12 * fract(seed * 11.))));
    g = min(g, line(f, vec2(second, 0.), vec2(second + .22, .24)) + .006);
    g = min(g, line(f, vec2(.8, 0.), vec2(.93, .13)) + .015);
    float hexagon = f.x * .985 + f.y * .1 - .12 - .2 * step(.55, fract(seed * 2.3));
    // Out of focus the same crystal runs together, till only its six sides are left of it.
    float edge = one_ * 1.3 + blur * .34, ice = max(smoothstep(edge, -edge, g - wide - blur * .06), .72 * smoothstep(edge, -edge, hexagon)) * smoothstep(1.5, 1. - blur * .7, d);
    // Rime between the arms makes it a body of snow and not a drawing of one.
    float rime = .34 * smoothstep(.95, .1, d) * (.7 + .3 * fract(seed * 17.)), there = ice + rime * (1. - ice);
    // Lit from above like what lies, blue in its own shade, and each arm a facet that catches the light when it is turned to it.
    float large = smoothstep(2., 6., r), facet = .5 + .5 * sin(arm * 1.9 + turn * 2. + tilt * 5. + seed * 20.), flash = pow(.5 + .5 * sin(time * 1.7 + seed * 80. + tilt * 4.), 24.), up = clamp(.5 - .5 * lit.y / r + .18 * lit.x / r * -1., 0., 1.);
    vec3 c = mix(vec3(.55, .66, .87), vec3(1., 1., .99), clamp(.3 + .55 * up + .5 * (facet - .5) * large + .15 * ice + flash, 0., 1.));
    float halo = .13 * exp(-2.4 * d0 * d0) + flash * .35 * exp(-3.4 * d0);
    // And once in a while all of it, with a glint in a cross.
    vec2 g2 = abs(at) / r; float star = smoothstep(.3, 0., blur) * flash * large * (exp(-g2.x * 16. - g2.y * 2.4) + exp(-g2.y * 16. - g2.x * 2.4)) * smoothstep(1.85, .9, max(g2.x, g2.y));
    return vec4(c * there + vec3(.8, .9, 1.) * halo * smoothstep(1.85, 1., d0) + star, there);
  }
  // Out of focus a grain is a soft point of light, sharp it glitters. Smeared out there is less of it in each place, and least where it was a moment ago.
  vec2 q = vec2(at.x, sign(at.y) * max(0., abs(at.y) - long_)) / r; float d0 = length(q), soft = mix(.42 + one_, .55, blur), smear = long_ / r;
  float there = smoothstep(1. + soft * .3, 1. - soft, d0) * mix(1., smoothstep(-1., .8, at.y / (long_ + r)), min(1., smear)) / (1. + .3 * smear), glitter = blur < .5 ? pow(.5 + .5 * sin(time * 2.3 + seed * 90.), 16.) : 0.;
  vec3 c = mix(vec3(.74, .84, 1.), vec3(1.), max(smoothstep(1., .1, d0) * (1. - blur * .5), glitter));
  return vec4(c * there, there) + vec4(vec3(.7) * glitter * exp(-1.6 * d0 * d0), 0.);
}`,
  lies: `vec4 lies() {
  float x = clamp(p.x, 0., box.z), h = high(x), base = down(x); if (h < .12) discard;
  float rise = (high(x + 3.) - high(x - 3.)) / 6., slope = rise - clamp((down(x + 1.) - down(x - 1.)) * .5, -3., 3.), steep = mix(slope, rise, wraps), top = base - h - (soft(vec2(p.x * .9, seed)) - .5) * .9 * min(1., h / 3.);
  // It hangs over in lobes, further on the side the wind blows it to.
  float lip = min(min(9., box.w * .1), h * .5) * (.2 + 1.15 * soft(vec2(p.x / 11., seed * 3.))) * (1. + .8 * lean * (x / box.z * 2. - 1.));
  float out_ = max(0., abs(p.x - box.z * .5) - box.z * .5); lip -= out_ * 2.; lip *= 1. - wraps * .75 * min(1., base / max(1., corner_ * .5)); top += out_ * out_ * .8;
  float under = base + lip, there = smoothstep(-.6, .6, (p.y - top) / sqrt(1. + steep * steep)) * smoothstep(.6, -.6, p.y - under) * smoothstep(.1, 1.2, h);
  float deep = clamp((p.y - top) / (h + lip), 0., 1.), body = smoothstep(under - 4.5, under, p.y);
  vec3 n = normalize(vec3(-slope * (1. - deep), -(1. - deep) * 1.1 + body * .7, .55 + deep * .5)), l = normalize(vec3(-.45, -.8, .42));
  vec3 c = mix(vec3(.5, .61, .82), vec3(1., 1., .99), clamp(.18 + .95 * max(0., dot(n, l)) + (soft(p * 1.4 + seed) - .5) * .12, 0., 1.));
  // Light goes into it a little way, so the crest glows.
  c += vec3(.1, .12, .16) * exp(-(p.y - top) / 3.);
  float g = hash1(floor(p / 1.3) + seed), glint = step(.982, g) * pow(.5 + .5 * sin(g * 1300. + time * .8), 18.);
  // What it stands on is in its shadow.
  float shade = .42 * exp(-max(0., p.y - under) / 5.) * smoothstep(14., 4., p.y - under) * step(under, p.y) * smoothstep(0., 8., h) * clamp(.5 - rounded(p - box.zw * .5, box.zw * .5, corner_), 0., 1.);
  return vec4(min(c + glint, 1.) * there, there) + vec4(0., 0., 0., shade * (1. - there));
}`,
};
