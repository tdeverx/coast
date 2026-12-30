import type { EffectInk } from '../../coastal';
import { coarse } from '../../coastal/effects/coarse';
import { loose, program, rowsOf, type Program, type Rgb } from '../../coastal/effects/loose';
import type { Cover } from '../../coastal/effects/marks';
import type { Ledge } from '../../coastal/effects/weather';
import { ferns } from './ferns';
import { species } from './leaves';
import type { Melt } from './melt';
import { clamp } from './noise';
import type { Rope } from './rope';
import * as shaders from './shaders';
import { PLACES, type Piece, type Sketch } from './sketch';

type Names = keyof typeof shaders;
/** How many numbers each kind of thing says about itself. */
const SPANS = { rim: 8, sheet: 16, speck: 4, wire: 8, bulb: 8, drop: 4 } as const;
/** The most things that can have snow on them at once. */
const ROWS = 64, SHEET = 120;
export type Things = { ledge: Ledge; page: boolean; art?: HTMLImageElement }[];

/** Draws what `Sketch` says is there, all of it on the graphics card. */
export function painter(gl: WebGL2RenderingContext, inks: Record<EffectInk, Rgb>) {
  const made = {} as Record<Names, Program>;
  /** Only what is used is put together, and only once it is. */
  const use = (name: Names) => { const { vertex, fragment, names } = shaders[name], one = (made[name] ??= program(gl, vertex, fragment, names)); gl.useProgram(one.program); gl.uniform2f(one.at.screen!, wide, high); return one.at; };
  const few = coarse(gl), cuts = loose(gl), heights = gl.createTexture(), blank = gl.createTexture(), plain = gl.createVertexArray();
  const lists = Object.fromEntries(Object.entries(SPANS).map(([name, span]) => {
    const array = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); rowsOf(gl, span / 4);
    for (let i = 0; i < span / 4; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, span * 4, i * 16);
    return [name, { array, buffer, rows: [] as number[], span }];
  })) as unknown as Record<keyof typeof SPANS, { array: WebGLVertexArrayObject; buffer: WebGLBuffer; rows: number[]; span: number }>;
  const send = (name: keyof typeof SPANS, corners = 4) => {
    const { array, buffer, rows, span } = lists[name], many = rows.length / span;
    if (!many) return;
    gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rows), gl.STREAM_DRAW);
    gl.drawArraysInstanced(corners === 4 ? gl.TRIANGLE_STRIP : gl.TRIANGLES, 0, corners, many);
  };
  const smooth = (kind: number) => { gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  const bind = (unit: number, texture: WebGLTexture | null, to: WebGLUniformLocation | null, kind: number = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, texture); gl.uniform1i(to, unit); };
  gl.bindTexture(gl.TEXTURE_2D, heights); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, PLACES, ROWS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); smooth(gl.TEXTURE_2D);
  let wide = 0, high = 0, shapes: WebGLTexture | undefined, fresh = 0;

  // Ice for each size of thing, two of each and those turned round, so no two beside each other look the same.
  const grown = new Map<string, { texture: WebGLTexture; wide: number; high: number; used: number }>();
  const iceOf = (ledge: Ledge, now: number) => {
    const size = (px: number) => Math.round(Math.log(px) / 0.14), { width, height } = ledge.own ?? ledge.box, key = `${size(width)} ${size(height)} ${Math.floor(ledge.seed) % 2}`;
    let one = grown.get(key);
    // One in each picture, painting them all at once would be felt.
    if (!one && fresh-- > 0) {
      const canvas = ferns(width, height), texture = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); smooth(gl.TEXTURE_2D);
      grown.set(key, (one = { texture, wide: canvas.width, high: canvas.height, used: now }));
      canvas.width = 0;
    }
    if (one) one.used = now;
    return one;
  };
  const heats = new WeakMap<Melt, WebGLTexture>();
  const heatOf = (melt?: Melt) => {
    if (!melt) return blank;
    let one = heats.get(melt);
    gl.activeTexture(gl.TEXTURE1);
    if (!one) { heats.set(melt, (one = gl.createTexture()!)); gl.bindTexture(gl.TEXTURE_2D, one); smooth(gl.TEXTURE_2D); } else gl.bindTexture(gl.TEXTURE_2D, one);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, melt.wide, melt.high, 0, gl.RED, gl.UNSIGNED_BYTE, melt.heat); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    return one;
  };
  // What is seen in a drop is small, so a small picture does.
  const arts = new Map<string, WebGLTexture | null>(), little = document.createElement('canvas');
  const artOf = (art: HTMLImageElement | undefined, box: Ledge['box']) => {
    if (!art?.complete || !art.naturalWidth) return null;
    let one = arts.get(art.currentSrc);
    if (one === undefined) {
      const w = (little.width = 160), h = (little.height = Math.round(clamp((160 * box.height) / box.width, 40, 320))), by = Math.max(w / art.naturalWidth, h / art.naturalHeight), at = little.getContext('2d')!;
      at.drawImage(art, (w - art.naturalWidth * by) / 2, (h - art.naturalHeight * by) / 2, art.naturalWidth * by, art.naturalHeight * by);
      try { one = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, one); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, little); smooth(gl.TEXTURE_2D); } catch { one = null; }
      arts.set(art.currentSrc, one);
    }
    return one;
  };

  const over = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const cut = (covers: Cover[]) => { if (!covers.length) return; cuts.clear(); for (const cover of covers) cuts.cover(cover); cuts.draw(wide, high, density); over(); };
  let density = 1;

  return {
    draw(sketch: Sketch, things: Things, all: Cover[], sharp: number) {
      // by hand: px. Glass this wide over the page is a side, and what stands on the page in its column is in the dark there
      const covers = all.filter(({ shows }) => !shows), sides = covers.filter(({ to, box }) => !to && box.width > 240);
      const { canvas } = gl, { here, set, now, pointer } = sketch;
      density = sharp; wide = sketch.width; high = sketch.height; fresh = 1;
      const w = Math.round(wide * density), h = Math.round(high * density);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); over();
      const seen = things.filter(({ ledge: { box, share } }) => share && box.width && box.y < high + 60 && box.y + box.height > -60 && box.x < wide && box.x + box.width > 0);
      const on = seen.filter(({ page, ledge }) => page && ledge.box.width < 0.9 * wide), bodies: Cover[] = on.map(({ ledge: { box, corner, share, layer } }) => ({ box, corner, share, layer }));

      const lamps = this.lamps(sketch);
      const tell = (at: Program['at'], reach: number, much: number) => {
        gl.uniform4fv(at.lamps!, lamps.spots); gl.uniform3fv(at.inks!, lamps.inks); gl.uniform1i(at.many!, lamps.many); gl.uniform1f(at.much!, much);
        gl.uniform4f(at.hand!, pointer.x, pointer.y, reach, set.light.reacts ? pointer.there : 0);
      };
      if (here.light) {
        few.begin(wide, high); gl.disable(gl.BLEND);
        const at = use('light'); tell(at, 0.42 * Math.max(wide, high), here.light * clamp(0.15 + set.light.amount / 100)); gl.uniform1f(at.time!, now); gl.bindVertexArray(plain); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        few.end(w, h); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); few.spread();
        const spots = use('dust'); gl.uniform1f(spots.time!, now + 100); gl.uniform1f(spots.much!, here.light * (0.35 + 0.65 * (set.light.amount / 100))); gl.uniform1f(spots.wind!, sketch.breeze); gl.uniform3fv(spots.ink!, lamps.inks.subarray(0, 3));
        gl.bindVertexArray(plain); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round((wide * high) / 15000));
        // It is behind what stands on the page, and shows on the edges of that.
        cut(bodies.map((body) => ({ ...body, share: body.share * 0.88 })));
      }
      this.pieces(sketch.pieces.filter(({ depth }) => depth < 0.45));
      if (sketch.pieces.length) cut(bodies);
      if (here.light && on.length) {
        lists.rim.rows = on.flatMap(({ ledge: { box, corner, share } }) => [box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, Math.min(corner, box.width / 2, box.height / 2), share, 0, 0]);
        tell(use('rim'), 300, here.light * clamp(0.3 + set.light.amount / 100)); send('rim');
      }
      // What such a thing wears would shine through that dark, so it goes.
      const clear = ({ box }: Ledge) => { const x = box.x + box.width / 2; return sides.reduce((left, { box: side, share }) => Math.min(left, 1 - share * clamp((Math.min(x - side.x, side.x + side.width - x) + 60) / 60)), 1); };
      for (const { ledge, art } of on) this.wears(sketch, ledge, clear(ledge), art);
      this.ropes(sketch, [...sketch.swags, ...on.filter(({ ledge }) => clear(ledge) > 0.5).flatMap(({ ledge }) => sketch.dressed.get(ledge)?.rope ?? [])]);
      this.pieces(sketch.pieces.filter(({ depth }) => depth >= 0.45), bodies);
      if (sketch.specks.length) { lists.speck.rows = sketch.specks.flatMap(({ x, y, r, left }) => [x, y, r, Math.min(1, left * 1.6)]); use('speck'); send('speck'); }
      cut(covers);
      // What stands over the page wears its own.
      for (const { page, ledge } of seen) if (!page) this.wears(sketch, ledge, 1);
      for (const [key, one] of grown) if (now - one.used > 20) { gl.deleteTexture(one.texture); grown.delete(key); }
    },
    /** Where the light comes from: over the screen, one for each colour, and it wanders. */
    lamps({ now, set, pointer }: Sketch) {
      const { colours, reacts } = set.light, many = Math.min(9, colours.length), spots = new Float32Array(36), all = new Float32Array(27);
      for (let i = 0; i < many; i++) {
        const x = wide * (0.1 + (0.8 * (i + 0.5)) / many) + Math.sin(now * 0.11 + i * 2) * 0.07 * wide;
        spots.set([x + (pointer.x - x) * (reacts ? 0.16 * pointer.there : 0), -0.14 * high, Math.max(wide, high) * (many > 2 ? 0.62 : 0.8), (many > 4 ? 0.7 : 0.95) + 0.12 * Math.sin(now * 0.4 + i * 1.7)], i * 4);
        all.set(inks[colours[i]!], i * 3);
      }
      return { many, spots, inks: all };
    },
    pieces(pieces: Piece[], bodies?: Cover[]) {
      if (!pieces.length) return;
      shapes ??= species(gl);
      const rows: number[] = [], shadows: number[] = [];
      // A shadow falls on what stands on the page. There is nothing behind the rest of it for one to fall on.
      const under = (x: number, y: number, soft: number) => bodies!.reduce((most, { box }) => Math.max(most, clamp(Math.min(x - box.x, box.x + box.width - x, y - box.y, box.y + box.height - y) / soft)), 0);
      for (const { kind, x, y, depth, size, long, curl, tilt, flip, turn, ink, on, of } of pieces) {
        const lies = !!on, [r, g, b] = inks[ink], near = depth > 0.95 && !lies, wild = 0.86 + 0.28 * ((size * 7.3) % 1);
        const row = [x, y, size, long, lies ? 1.05 : of === 'leaves' ? 0.7 + 0.8 * Math.sin(flip * 2 + turn) : flip, lies ? tilt * 0.4 : tilt, turn, curl, r * wild, g * wild, b, near ? 0.8 : 0.45 + 0.55 * clamp(depth * 2), kind, near ? 3.2 : depth < 0.3 && !lies ? 1.6 : -0.4, 0, lies ? 3 : 12 + 26 * depth];
        rows.push(...row);
        const shade = bodies ? (lies ? 0.8 : under(x + 6, y + 13, 0.7 * size)) : 0;
        if (shade) { row[11] = row[11]! * shade; shadows.push(...row); }
      }
      const at = use('sheet'); bind(0, shapes, at.shapes!, gl.TEXTURE_2D_ARRAY);
      if (shadows.length) { lists.sheet.rows = shadows; gl.uniform1f(at.shadow!, 0.38); send('sheet', SHEET); }
      lists.sheet.rows = rows; gl.uniform1f(at.shadow!, 0); send('sheet', SHEET);
    },
    ropes({ here, set, now }: Sketch, ropes: Rope[]) {
      if (!here.lights || !ropes.length) return;
      const { colours, timing } = set.lights;
      lists.wire.rows = ropes.flatMap(({ points }) => { let far = 0; return points.slice(1).flatMap((to, i) => { const from = points[i]!, at = far; far += Math.hypot(to.x - from.x, to.y - from.y); return [from.x, from.y, to.x, to.y, at, 1.15, 0, 0]; }); });
      lists.bulb.rows = ropes.flatMap((rope) => rope.bulbs.flatMap(({ at, ink, beat }) => {
        const { x, y, turn } = rope.place(at), lit = timing === 'bursts' ? 0.06 + 0.94 * Math.max(0, Math.sin(now * 2.1 + beat)) ** 2 : 0.84 + 0.12 * Math.sin(now * 0.8 + beat) + 0.04 * Math.sin(now * 7 + beat * 5);
        return [x, y + 5, 5.2, turn * 0.55, ...inks[colours[ink % colours.length] ?? 'gold'], lit];
      }));
      gl.uniform1f(use('wire').much!, here.lights); send('wire');
      gl.uniform1f(use('bulb').much!, here.lights); send('bulb');
    },
    wears(sketch: Sketch, ledge: Ledge, much: number, art?: HTMLImageElement) {
      const one = sketch.dressed.get(ledge), { here, set, now, pointer } = sketch, { box, seed } = ledge, share = ledge.share * much, corner = Math.min(ledge.corner, box.width / 2, box.height / 2);
      if (!one || much < 0.01) return;
      const hand = (at: Program['at'], reacts: boolean) => gl.uniform4f(at.hand!, pointer.x, pointer.y, 0, reacts ? pointer.there : 0);
      const start = (name: 'ice' | 'drop' | 'drift', much: number) => { const at = use(name); gl.uniform4f(at.box!, box.x, box.y, box.width, box.height); gl.uniform1f(at.corner_!, corner); gl.uniform1f(at.much!, much * share); return at; };
      if (one.beads.length && here.drops) {
        const picture = artOf(art, box), at = start('drop', here.drops);
        bind(0, picture ?? blank, at.art!); gl.uniform1f(at.arted!, picture ? 1 : 0);
        lists.drop.rows = one.beads.flatMap(({ u, v, r, speed }) => [u, v, Math.max(0.3, r), 1 + Math.min(0.7, speed / 200)]);
        send('drop');
      }
      const ice = one.ice > 0.005 && here.frost ? iceOf(ledge, now) : undefined;
      if (ice) {
        const heat = heatOf(one.melt), at = start('ice', here.frost), way = Math.floor(seed * 7) % 4;
        bind(0, ice.texture, at.ferns!); bind(1, heat, at.heat!); gl.uniform2f(at.texel!, 1 / ice.wide, 1 / ice.high); gl.uniform1f(at.grown!, 0.06 + 0.94 * one.ice); gl.uniform1f(at.grows!, 0);
        gl.uniform1f(at.time!, now); gl.uniform1f(at.seed!, seed % 50); gl.uniform2f(at.flip!, way & 1, way >> 1); hand(at, set.frost.reacts);
        gl.bindVertexArray(plain); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (one.snow && here.settled) {
        const row = rows++ % ROWS, at = start('drift', here.settled), glow = set.light.on && here.light ? inks[set.light.colours[0]!] : [1, 1, 1];
        bind(2, heights, at.heights!); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, PLACES, 1, gl.RED, gl.FLOAT, one.snow); gl.uniform1i(at.row!, row); gl.uniform1f(at.grows!, 60);
        gl.uniform1f(at.time!, now); gl.uniform1f(at.seed!, seed % 50); gl.uniform4f(at.glow!, glow[0]!, glow[1]!, glow[2]!, here.light * 0.5); hand(at, set.settled.reacts);
        gl.bindVertexArray(plain); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.activeTexture(gl.TEXTURE0);
    },
    clear() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
  };
}
let rows = 0;
