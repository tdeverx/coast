// How a sticker bends, and how light falls on it. One shape for all of its life: flat on the sheet, rolled back while it is pulled, hanging on a finger, and pressed onto the wall.
import * as THREE from 'three';

/** The same light on what is in the hand and on what is stuck, so nothing changes when one becomes the other. */
const light = /* glsl */ `
uniform vec2 lamp; uniform float eye, dark;
float soft(float x, float at, float wide) { float d = (x - at) / wide; return exp(-d * d); }
vec3 chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
/* What a foil runs through: every colour there is, or the three of the artwork. */
vec3 run(float t, mat3 tint, float own) {
  vec3 all = .5 + .5 * cos(6.2832 * (t + vec3(0., .33, .67))); t = fract(t) * 3.; float k = smoothstep(.1, .9, fract(t));
  return mix(all, t < 1. ? mix(tint[0], tint[1], k) : t < 2. ? mix(tint[1], tint[2], k) : mix(tint[2], tint[0], k), own);
}
/* finish: how much holo, glitter and gold. shine: gloss over all of it. glow: light it gives by itself once it is dark. p: where on the sticker, in px. */
vec3 lit(vec3 colour, vec3 n, vec3 at, vec3 finish, float shine, float glow, vec2 p, mat3 tint, float own) {
  vec3 v = normalize(vec3(0., 0., eye) - at), r = reflect(-v, n);
  float lean = dot(n, normalize(vec3(lamp * .5 + vec2(-.25, .55), 1.)));
  float flatly = dot(vec3(0., 0., 1.), normalize(vec3(lamp * .5 + vec2(-.25, .55), 1.)));
  float across = r.x * .8 + r.y * .6 + lamp.x * .12, l = dot(colour, vec3(.3, .59, .11));
  vec3 rainbow = run(across * 1.5 + (at.x - at.y) / 520., tint, own);
  colour = mix(colour, clamp(colour * (.72 + rainbow * .5) + rainbow * (.1 + .3 * soft(fract(across * 1.7 + (at.x + at.y) / 900.), .5, .16)), 0., 1.), finish.x * .9);
  float band = .5 + .5 * sin(across * 11. + (at.x + at.y * .7) / 46. + l * 2.4 + lamp.x * 2.);
  vec3 gold = mix(mix(vec3(.24, .13, .02), vec3(.93, .66, .2), smoothstep(.02, .62, l)), vec3(1., .94, .7), smoothstep(.5, .95, l)); gold = gold * (.76 + .4 * band) + vec3(1., .9, .55) * pow(band, 9.) * .3 * smoothstep(.1, .5, l);
  colour = mix(colour, gold, finish.z);
  vec2 q = mat2(.8, .6, -.6, .8) * p / 2.2; vec3 grain = chance(floor(q) + 7.); float round_ = smoothstep(.6, .25, length(fract(q) - .5 - (grain.xy - .5) * .5)); float spark = round_ * pow(max(0., dot(normalize(vec3(r.xy * 1.6 + lamp * .45 + at.xy / 900., 1.)), normalize(vec3((grain.xy * 2. - 1.) * .9, 1.)))), 90.);
  colour = mix(colour, colour * (.9 + .34 * (grain.z - .3) * round_) + .05 * grain.x * round_ + own * .16 * grain.y * round_ * run(grain.z, tint, 1.) + spark * mix(vec3(1.), run(grain.z, tint, own), .45 + .3 * own) * 1.2, finish.y);
  colour = mix(colour, colour * vec3(.92, 1., .93) + vec3(.02, .05, .02), glow);
  float shade = clamp(1. + (lean - flatly) * 1.25, .34, 1.12);
  float bent = 1. - n.z, all = max(shine, max(finish.x, max(finish.y, finish.z)) * .8);
  float window = soft(across, .62, .07) + .7 * soft(across, .84, .035) + .55 * soft(across, -.7, .1);
  float sheen = soft(across - lamp.x * .1, .16, .05) * .07 + soft(across - lamp.x * .1, .25, .02) * .05;
  float streak = fract((at.x * .82 + at.y * .57) / 300. - lamp.x * .45 + across * .8);
  float gloss = (soft(streak, .5, .075) * .34 + soft(streak, .64, .018) * .3) * shine;
  vec3 day = colour * shade + window * (.16 + .42 * all) * smoothstep(0., .06, bent) + sheen * (.2 + all) + gloss;
  return mix(day, day * .05 + glow * mix(vec3(.05, .42, .3), vec3(.62, 1., .74), smoothstep(.05, .95, l)) * .95, dark);
}`;
/** The colours carry a finish, the white rim doesn't. */
const foil = /* glsl */ `float foil(vec3 c) { return 1. - smoothstep(.9, .985, min(c.r, min(c.g, c.b))); }`;
/** What each finish is made of: holo, gold; and gloss, and light of its own. Glitter goes on top of any of them, and holo and glitter shine in every colour or in the artwork's: "holo+own+glitter". */
const made = { plain: [0, 0, 0, 0], shiny: [0, 0, 1, 0], holo: [1, 0, 0.35, 0], gold: [0, 1, 0.3, 0], glow: [0, 0, 0, 1] };
const dress = (uniforms, finish, tint) => { const with_ = finish.split('+'), [holo, gold, shine, glow] = made[with_[0]] ?? made.plain; uniforms.finish.value.set(holo, with_.includes('glitter') ? 1 : 0, gold); uniforms.gloss.value.set(shine, glow); const own = !!tint && with_.includes('own'); uniforms.own.value = own ? 1 : 0; if (own) uniforms.tint.value.set(...[0, 1, 2].flatMap((row) => tint.map((colour) => colour[row]))); return own; };

const bend = /* glsl */ `
uniform float size, mode, front, round, high, curl, flip, wave, clock, pressed, squash; uniform vec2 way, pin, lean, blow; uniform vec4 bubbles[3];
/* Pulled: what is off the sheet goes round a roll of radius "round" that lies at "front", and back over the rest. */
vec3 pulled(vec2 p) {
  float s = dot(p, way), a = front - s; if (a <= 0.) return vec3(p, 0.);
  vec2 rest = p - way * s; float turn = a / round;
  if (turn < 3.14159) return vec3(rest + way * (front - sin(turn) * round), (1. - cos(turn)) * round);
  float over = a - 3.14159 * round; return vec3(rest + way * (front + over), 2. * round - min(over * .1, round * .7));
}
/* In the hand: it hangs on "pin". It keeps some of the curl it was peeled with, the air bends it, and it swings over once when it comes off. */
vec3 held(vec2 p) {
  vec2 q = p - pin; float s = dot(q, way), w = dot(q, blow), force = length(blow);
  float z = .5 * curl * s * s + (force > 0. ? .5 * w * w / force * (w < 0. ? 1.9 : .35) : 0.);
  float far = length(q) / size;
  z += wave * size * far * sin(far * 9. - clock * 26. + dot(q, vec2(.02, .013)));
  z = z / (1. + abs(z) / (size * .9));
  vec2 rest = q - way * s; float in_ = 1. - .45 * min(1., abs(z) / size); s *= in_;
  vec3 o = vec3(rest * in_ + way * (s * cos(flip) - z * sin(flip)), s * sin(flip) + z * cos(flip));
  o.z += dot(lean, o.xy) + high;
  /* It meets the wall where the finger is first, and the rest follows outwards. */
  float free = pressed < -.5 ? 1. : smoothstep(pressed, pressed + .55, far);
  return mix(vec3(q * squash, 0.), o, free);
}
vec3 bent(vec2 p) {
  vec3 o = mode < .5 ? pulled(p) : held(p);
  for (int i = 0; i < 3; i++) { vec2 d = (p - bubbles[i].xy) / max(bubbles[i].w, .001); float k = max(0., 1. - dot(d, d)); o.z += bubbles[i].z * k * k; }
  return o;
}`;

const top = {
  vertex: /* glsl */ `${bend} varying vec2 at; varying vec3 n; varying vec3 place; varying vec2 spun;
    void main() { at = uv; spun = normalize((modelMatrix * vec4(1., 0., 0., 0.)).xy); vec2 p = position.xy * size; vec3 o = bent(p); float e = size * .012;
      n = normalize(mat3(modelMatrix) * cross(bent(p + vec2(e, 0.)) - o, bent(p + vec2(0., e)) - o));
      vec4 w = modelMatrix * vec4(o, 1.); place = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: /* glsl */ `${light}${foil} uniform sampler2D map; uniform float size, mode, front, round, part; uniform vec3 finish; uniform vec2 way, gloss; uniform mat3 tint; uniform float own; varying vec2 at; varying vec3 n; varying vec3 place; varying vec2 spun;
    void main() { /* What is still down is drawn first, then the shadow on it, then what is rolled back over it. */
      if ((mode > .5 || dot((at - .5) * size, way) < front - round * 1.5708) != (part > .5)) discard;
      vec4 c = texture2D(map, at); float a = clamp((c.a - .5) / max(fwidth(c.a), .0001) + .5, 0., 1.); if (a < .02) discard;
      vec3 colour = c.rgb / max(c.a, .001), m = normalize(n), o; 
      /* The rim is cut, so its edge takes the light. */
      float d = 1.6 / size; vec2 rim = vec2(texture2D(map, at - vec2(d, 0.)).a - texture2D(map, at + vec2(d, 0.)).a, texture2D(map, at - vec2(0., d)).a - texture2D(map, at + vec2(0., d)).a); rim = mat2(spun.x, spun.y, -spun.y, spun.x) * rim;
      if (gl_FrontFacing) o = lit(colour, normalize(m - vec3(rim * .25, 0.)), place, finish * foil(colour), gloss.x, gloss.y, at * size, tint, own);
      else { m = -m; float ghost = dot(colour, vec3(.33)); o = lit(mix(vec3(.86, .835, .78), vec3(ghost) * vec3(.9, .87, .8), .16), m, place, vec3(0.), 0., 0., at * size, tint, 0.) * .97; }
      gl_FragColor = vec4(o * a, a); }`,
};
const dark = {
  /* The same shape, thrown onto what is under it. The higher a part is, the further off and the softer. */
  vertex: /* glsl */ `${bend} uniform float under, touch; varying vec2 at; varying float up;
    void main() { at = uv; vec3 o = bent(position.xy * size * 1.18); at = (uv - .5) * 1.18 + .5; vec4 w = modelMatrix * vec4(o, 1.); up = max(touch, w.z - under); w.xy += vec2(.34, -.62) * up; w.z = under; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: /* glsl */ `uniform sampler2D map; uniform float size; varying vec2 at; varying float up;
    float cover(vec2 p) { vec2 i = step(vec2(0.), p) * step(p, vec2(1.)); return textureLod(map, p, clamp(log2(up / size * 60. + 1.), 0., 4.5)).a * i.x * i.y; }
    void main() { float r = .012 + up / size * .12, a = 0.; for (int i = 0; i < 12; i++) { float t = float(i) * 2.39996, k = sqrt((float(i) + .5) / 12.); a += cover(at + vec2(cos(t), sin(t)) * k * r); }
      a = a / 12. * .56 * smoothstep(0., 3., up) / (1. + up / size * .9); gl_FragColor = vec4(0., 0., 0., a); }`,
};

const blend = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
const grid = new THREE.PlaneGeometry(1, 1, 72, 72);

export function makeVinyl(map, finish, size, shared, tint) {
  const uniforms = {
    ...shared, map: { value: map }, finish: { value: new THREE.Vector3() }, gloss: { value: new THREE.Vector2() }, tint: { value: new THREE.Matrix3() }, own: { value: 0 }, size: { value: size }, mode: { value: 0 }, front: { value: -9999 }, round: { value: size * 0.1 }, way: { value: new THREE.Vector2(1, 0) },
    pin: { value: new THREE.Vector2() }, high: { value: 0 }, curl: { value: 0 }, flip: { value: 0 }, wave: { value: 0 }, clock: { value: 0 }, pressed: { value: -1 }, squash: { value: 1 }, lean: { value: new THREE.Vector2() }, blow: { value: new THREE.Vector2() },
    bubbles: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 1)) }, under: { value: 0 }, touch: { value: 0 },
  };
  dress(uniforms, finish, tint);
  const face = (part) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, part: { value: part } }, vertexShader: top.vertex, fragmentShader: top.fragment, side: THREE.DoubleSide, ...blend, transparent: true, alphaToCoverage: false }), down = face(0), up = face(1);
  const shade = new THREE.ShaderMaterial({ uniforms, vertexShader: dark.vertex, fragmentShader: dark.fragment, side: THREE.DoubleSide, ...blend, depthWrite: false });
  const group = new THREE.Group(), mesh = new THREE.Mesh(grid, up), flat = new THREE.Mesh(grid, down), shadow = new THREE.Mesh(grid, shade);
  mesh.frustumCulled = flat.frustumCulled = shadow.frustumCulled = false; group.add(flat, shadow, mesh);
  return { group, uniforms, dress: (finish) => dress(uniforms, finish, tint), layer(at) { flat.renderOrder = at; shadow.renderOrder = at + 0.2; mesh.renderOrder = at + 0.4; }, dispose() { down.dispose(); up.dispose(); shade.dispose(); } };
}

/** One lying flat that is drawn by itself every frame, as cheaply as that goes. Only for finding out what pressing them together saves. */
const plain = new THREE.PlaneGeometry(1, 1);
export function makeFlat(map, finish, size, shared, tint) { const one = makeVinyl(map, finish, size, shared, tint), mesh = one.group.children[0]; mesh.removeFromParent(); mesh.geometry = plain; return { mesh, dispose: () => one.dispose() }; }

/** Everything that is stuck is four pictures: its colours, which way each spot faces, what it is printed on, and whose colours its foil has. So a full wall costs what an empty one does, and still shines. */
export function makeWall(shared) {
  const quad = new THREE.PlaneGeometry(1, 1), flat = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -10, 10), stage = new THREE.Scene();
  const stamp = new THREE.ShaderMaterial({ ...blend, depthTest: false, depthWrite: false, uniforms: { map: { value: null }, finish: { value: new THREE.Vector3() }, gloss: { value: new THREE.Vector2() }, tint: { value: new THREE.Matrix3() }, own: { value: 0 }, ink: { value: 0 }, facts: { value: 0 }, size: { value: 1 }, turn: { value: 0 } },
    vertexShader: 'varying vec2 at; void main() { at = (uv - .5) * 1.2 + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 1.2, 1.); }',
    fragmentShader: `${foil} uniform sampler2D map; uniform vec3 finish; uniform vec2 gloss; uniform float facts, size, turn, ink; varying vec2 at;
      vec4 pick(vec2 p) { vec2 i = step(vec2(0.), p) * step(p, vec2(1.)); return texture2D(map, p) * i.x * i.y; }
      void main() { vec4 c = pick(at); float a = clamp((c.a - .5) / max(fwidth(c.a), .0001) + .5, 0., 1.); vec3 colour = c.rgb / max(c.a, .001);
        if (facts > 2.5) { if (a < .5) discard; gl_FragColor = vec4(ink / 255., 0., 0., 1.); return; }
        if (facts > 1.5) { gl_FragColor = vec4(finish * foil(colour) * a, a); return; }
        if (facts > .5) { float d = 1.6 / size; vec2 rim = vec2(pick(at - vec2(d, 0.)).a - pick(at + vec2(d, 0.)).a, pick(at - vec2(0., d)).a - pick(at + vec2(0., d)).a); rim = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * rim;
          gl_FragColor = vec4(vec3(.5 + .5 * gloss.x - .5 * gloss.y, rim * .5 + .5) * a, a); return; }
        float s = 0.; for (int i = 0; i < 16; i++) { float t = float(i) * 2.39996, k = sqrt((float(i) + .5) / 16.); vec2 o = vec2(cos(t), sin(t)) * k * 5. + mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * vec2(-1., 1.8); s += pick(at + o / size).a; }
        s = s / 16. * .42; gl_FragColor = vec4(colour * a, a + s * (1. - a)); }` });
  const one = new THREE.Mesh(quad, stamp); stage.add(one);
  const make = () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.UnsignedByteType }), colours = make(), facts = make(), prints = make(), inks = make(), all = [colours, facts, prints, inks];
  // Which three colours a number stands for. Zero is all of them. Numbers can't be blended, so that picture is read spot by spot.
  inks.texture.minFilter = inks.texture.magFilter = THREE.NearestFilter; const wells = new Uint8Array(3 * 256 * 4), known = new Map(), palette = new THREE.DataTexture(wells, 3, 256); palette.needsUpdate = true;
  const number = (tint) => { const key = tint.flat().join(); let at = known.get(key); if (!at) { at = (known.size % 255) + 1; known.set(key, at); tint.forEach((colour, i) => wells.set([...colour.map((v) => Math.round(v * 255)), 255], (at * 3 + i) * 4)); palette.needsUpdate = true; } return at; };
  const material = new THREE.ShaderMaterial({ ...blend, depthWrite: false, uniforms: { ...shared, colours: { value: colours.texture }, facts: { value: facts.texture }, prints: { value: prints.texture }, inks: { value: inks.texture }, palette: { value: palette }, veil: { value: 1 }, hit: { value: new THREE.Vector4(0, 0, 9, 0) } },
    vertexShader: 'varying vec2 at; varying vec3 place; void main() { at = uv; vec4 w = modelMatrix * vec4(position, 1.); place = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${light} uniform sampler2D colours, facts, prints, inks, palette; uniform vec4 hit; uniform float veil; varying vec2 at; varying vec3 place;
      void main() { vec4 c = texture2D(colours, at), f = texture2D(facts, at); vec3 o = c.rgb; if (c.a < .003) discard;
        if (f.a > .01) { vec3 facing = vec3(-(f.gb / f.a * 2. - 1.) * .25, 1.);
          /* A slap goes through everything that is stuck round it. */
          vec2 d = place.xy - hit.xy; float far = length(d), ring = soft(far, hit.z * 1500., 60.) * hit.w * exp(-hit.z * 4.); facing.xy += d / max(far, 1.) * ring * .5;
          float ink = floor(texture2D(inks, at).r * 255. + .5), row = (ink + .5) / 256.; mat3 tint = mat3(texture2D(palette, vec2(1. / 6., row)).rgb, texture2D(palette, vec2(.5, row)).rgb, texture2D(palette, vec2(5. / 6., row)).rgb);
          float g = f.r / f.a * 2. - 1.; o = lit(c.rgb / f.a, normalize(facing), place, texture2D(prints, at).rgb / f.a, max(g, 0.), max(-g, 0.), place.xy, tint, step(.5, ink)) * f.a; }
        gl_FragColor = vec4(o, c.a) * veil; }` });
  const mesh = new THREE.Mesh(quad, material); mesh.renderOrder = 0;
  let w = 1, h = 1, scale = 1;
  return {
    mesh, all, hit: material.uniforms.hit.value, veil: material.uniforms.veil,
    resize(wide, high, by) { w = wide; h = high; scale = by; mesh.scale.set(w, h, 1); for (const target of all) target.setSize(Math.round(w * by), Math.round(h * by)); },
    clear(renderer) { for (const target of all) { renderer.setRenderTarget(target); renderer.clear(); } renderer.setRenderTarget(null); },
    /** Until it is called without anything, only a square of this size is touched. */
    within(x, y, size) { for (const target of all) { target.scissorTest = size !== undefined; if (size !== undefined) target.scissor.set(Math.round((x + (w - size) / 2) * scale), Math.round((y + (h - size) / 2) * scale), Math.round(size * scale), Math.round(size * scale)); else target.scissor.set(0, 0, target.width, target.height); } },
    /** Presses one into it. x and y in px from the middle. */
    stamp(renderer, map, finish, size, x, y, turn, tint) {
      one.position.set(x / w, y / h, 0); one.scale.set(1, 1, 1); one.matrixAutoUpdate = false;
      const c = Math.cos(turn) * size, s = Math.sin(turn) * size; one.matrix.set(c / w, -s / w, 0, x / w, s / h, c / h, 0, y / h, 0, 0, 1, 0, 0, 0, 0, 1); one.matrixWorldNeedsUpdate = true;
      Object.assign(stamp.uniforms.map, { value: map }); stamp.uniforms.ink.value = dress(stamp.uniforms, finish, tint) ? number(tint) : 0; stamp.uniforms.size.value = size; stamp.uniforms.turn.value = turn;
      const auto = renderer.autoClear; renderer.autoClear = false;
      for (const [target, k] of [[colours, 0], [facts, 1], [prints, 2], [inks, 3]]) { stamp.uniforms.facts.value = k; renderer.setRenderTarget(target); renderer.render(stage, flat); }
      renderer.setRenderTarget(null); renderer.autoClear = auto;
    },
  };
}

/** The sheet they come on: waxed paper, with a line round where each one goes. */
export async function drawSheet(pictures, wide, high, pad, cell, cols, by, head, [name, line], shared) {
  const edge = 40, canvas = document.createElement('canvas'), g = canvas.getContext('2d'); canvas.width = (wide + 2 * edge) * by; canvas.height = (high + 2 * edge) * by; g.scale(by, by); g.translate(edge, edge);
  const paper = () => { g.beginPath(); g.roundRect(0, 0, wide, high, 20); };
  g.save(); g.shadowColor = 'rgb(0 0 0 / 0.5)'; g.shadowBlur = 26 * by; g.shadowOffsetY = 12 * by; g.fillStyle = '#eceae4'; paper(); g.fill(); g.restore();
  g.save(); paper(); g.clip(); const shine = g.createLinearGradient(0, 0, wide, high); shine.addColorStop(0, '#f8f7f3'); shine.addColorStop(0.45, '#e9e7e1'); shine.addColorStop(0.55, '#f3f1ec'); shine.addColorStop(1, '#dddad3'); g.fillStyle = shine; g.fillRect(0, 0, wide, high);
  g.save(); g.rotate(-0.42); g.font = '800 13px Inter, system-ui, sans-serif'; g.fillStyle = 'rgb(60 70 110 / 0.09)'; for (let y = -200; y < high * 2; y += 34) for (let x = -high; x < wide * 2; x += 92) g.fillText('Coast', x + ((y / 34) % 2) * 46, y); g.restore();
  // Whose they are, printed on the paper itself.
  const short = (text, most) => { if (g.measureText(text).width <= most) return text; while (text && g.measureText(`${text}…`).width > most) text = text.slice(0, -1); return `${text.trimEnd()}…`; };
  g.textBaseline = 'middle'; g.fillStyle = '#26262b'; g.font = '800 14px Inter, system-ui, sans-serif'; const x0 = pad + 12, y0 = pad + head / 2, more = (g.font = '600 11px Inter, system-ui, sans-serif', g.measureText(line).width); g.globalAlpha = 0.6; g.textAlign = 'right'; g.fillText(line, wide - x0, y0); g.globalAlpha = 1; g.textAlign = 'left'; g.font = '800 14px Inter, system-ui, sans-serif'; g.fillText(short(name, wide - 2 * x0 - more - 16), x0, y0);
  for (const [i, image] of pictures.entries()) {
    const x = pad + (i % cols) * cell, y = pad + head + Math.floor(i / cols) * cell, mask = document.createElement('canvas'), m = mask.getContext('2d'); mask.width = mask.height = Math.ceil(cell * by);
    m.drawImage(image, 0, 0, mask.width, mask.height); m.globalCompositeOperation = 'source-in'; m.fillStyle = '#b9b4a8'; m.fillRect(0, 0, mask.width, mask.height);
    // The cut, and inside it the paper without anything on it, a little shinier.
    for (let t = 0; t < 8; t++) g.drawImage(mask, x + Math.cos(t * 0.785) * 1.2, y + Math.sin(t * 0.785) * 1.2, cell, cell);
    m.fillStyle = '#e3e0d8'; m.fillRect(0, 0, mask.width, mask.height); g.drawImage(mask, x, y, cell, cell);
    const gloss = m.createLinearGradient(0, 0, mask.width, mask.height); gloss.addColorStop(0.3, 'rgb(255 255 255 / 0)'); gloss.addColorStop(0.5, 'rgb(255 255 255 / 0.75)'); gloss.addColorStop(0.62, 'rgb(255 255 255 / 0)'); m.globalCompositeOperation = 'source-atop'; m.fillStyle = gloss; m.fillRect(0, 0, mask.width, mask.height); g.drawImage(mask, x, y, cell, cell);
  }
  g.restore();
  const map = new THREE.CanvasTexture(canvas); map.premultiplyAlpha = true; map.colorSpace = THREE.NoColorSpace; map.anisotropy = 4;
  const material = new THREE.ShaderMaterial({ ...blend, depthFunc: THREE.AlwaysDepth, uniforms: { map: { value: map }, dark: shared.dark }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D map; uniform float dark; varying vec2 at; void main() { gl_FragColor = texture2D(map, at); if (gl_FragColor.a < .01) discard; gl_FragColor.rgb *= 1. - .92 * dark; }' });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide + 2 * edge, high + 2 * edge), material);
  return { mesh, dispose() { map.dispose(); material.dispose(); mesh.geometry.dispose(); } };
}
