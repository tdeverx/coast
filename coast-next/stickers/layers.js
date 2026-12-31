// The print layer: any sticker again as a screen print or in pixels, whatever it is printed on. It works on the finished picture, so it needs nothing but that and the title's five colours. No canvas filters, because Safari has none.

/** How a layer is written behind a sticker's id: `12/popout~pixel.medium.own`. */
export const layerOf = (id) => { const [, spec] = id.split('~'); if (!spec) return; const [what, detail = 'medium', colours = 'own'] = spec.split('.'); return { what, detail, colours }; };
export const bareId = (id) => id.split('~')[0];

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), clamp = (v) => Math.max(0, Math.min(1, v)), light = ([r, g, b]) => r * 0.3 + g * 0.59 + b * 0.11, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Twice an average over 2r+1 across and down, which is as good as a soft blur. */
const blur = (from, n, r) => { let a = from; for (let pass = 0; pass < 2; pass++) for (const [step, line] of [[1, n], [n, 1]]) { const o = new Float32Array(n * n); for (let l = 0; l < n; l++) { const at = l * line; let sum = 0; for (let i = -r; i < n + r; i++) { if (i + r < n) sum += a[at + (i + r) * step]; if (i - r - 1 >= 0) sum -= a[at + (i - r - 1) * step]; if (i >= 0 && i < n) o[at + i * step] = sum / (2 * r + 1); } } a = o; } return a; };
/** How far every spot is from the nearest one that is in. */
const distance = (inside, n) => { const far = 1e9, d = new Float64Array(n * n), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1); for (let i = 0; i < n * n; i++) d[i] = inside[i] ? 0 : far;
  for (const [step, line] of [[n, 1], [1, n]]) for (let l = 0; l < n; l++) { const at = l * line; for (let i = 0; i < n; i++) f[i] = d[at + i * step]; let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity; for (let q = 1; q < n; q++) { let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * (q - p)); } while (s <= z[k] && --k >= 0); v[++k] = q; z[k] = s; z[k + 1] = Infinity; } for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; d[at + q * step] = (q - v[j]) ** 2 + f[v[j]]; } }
  return d.map(Math.sqrt); };
/** Everything that can be reached from outside without crossing what `wall` says is there. */
const reached = (n, open) => { const seen = new Uint8Array(n * n), line = [], push = (i) => { if (!seen[i] && open(i)) { seen[i] = 1; line.push(i); } }; for (let i = 0; i < n; i++) { push(i); push(i * n); push(n * (n - 1) + i); push(i * n + n - 1); } while (line.length) { const i = line.pop(), x = i % n; if (x) push(i - 1); if (x < n - 1) push(i + 1); if (i >= n) push(i - n); if (i < n * (n - 1)) push(i + n); } return seen; };
/** So many colours that together come closest to these. */
const fewer = (px, many) => { const sorted = px.toSorted((a, b) => light(a) - light(b)); let m = Array.from({ length: many }, (_, j) => sorted[Math.floor((j + 0.5) / many * sorted.length)]); for (let r = 0; r < 9; r++) { const s = m.map(() => [0, 0, 0, 0]); for (const c of px) { const o = s[nearest(m, c)]; o[0] += c[0]; o[1] += c[1]; o[2] += c[2]; o[3]++; } m = m.map((o, j) => (s[j][3] ? [0, 1, 2].map((e) => s[j][e] / s[j][3]) : o)); } return m; };
const nearest = (m, c) => { let best = 0, least = 1e9; m.forEach((o, j) => { const e = (o[0] - c[0]) ** 2 * 0.9 + (o[1] - c[1]) ** 2 * 1.6 + (o[2] - c[2]) ** 2 * 0.7; if (e < least) { least = e; best = j; } }); return best; };
const dots = { fine: 5, medium: 7.5, coarse: 11 }, cells = { fine: 5, medium: 8, coarse: 13 };

/** A sticker's picture with a layer on it. `picked`: ground, front, third, light, dark. */
export function layered(image, layer, picked) {
  if (!layer) return image; const n = image.width, g = image.getContext('2d', { willReadFrequently: true }), src = g.getImageData(0, 0, n, n).data, [ground, front, third, pale, deep] = picked.map(rgb);
  // The white edge isn't part of the picture: whatever is white and joined to the outside is only paper.
  const paper = reached(n, (i) => src[i * 4 + 3] < 250 || Math.min(src[i * 4], src[i * 4 + 1], src[i * 4 + 2]) > 240), inside = distance(paper, n), solid = (i) => inside[i] > 1.2;
  const out = document.createElement('canvas'); out.width = out.height = n; const q = out.getContext('2d'), made = q.createImageData(n, n), p = made.data, put = (i, [r, gg, b], a = 1) => { p[i * 4] += (r - p[i * 4]) * a; p[i * 4 + 1] += (gg - p[i * 4 + 1]) * a; p[i * 4 + 2] += (b - p[i * 4 + 2]) * a; };
  for (let i = 0; i < n * n; i++) { p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = 255; p[i * 4 + 3] = src[i * 4 + 3]; }

  if (layer.what === 'print') {
    // Light to dark in four inks. Between the middle two there are dots.
    const own = new Float32Array(n * n), there = new Float32Array(n * n); for (let i = 0; i < n * n; i++) if (solid(i)) { there[i] = 1; own[i] = light([src[i * 4], src[i * 4 + 1], src[i * 4 + 2]]); } const soft = blur(own, n, 1), much = blur(there, n, 1), all = []; for (let i = 0; i < n * n; i++) if (there[i]) { soft[i] /= much[i]; if (i % 5 === 0) all.push(soft[i]); } if (!all.length) return image; all.sort((a, b) => a - b);
    const at = (s) => all[Math.floor(all.length * s)], a1 = at(0.34), a2 = Math.max(at(0.62), a1 + 6), a3 = Math.max(at(0.84), a2 + 6), size = dots[layer.detail] ?? dots.medium;
    const inks = layer.colours === 'grey' ? [[18, 18, 22], [92, 92, 98], [172, 172, 176], [250, 249, 245]] : layer.colours === 'one' ? [mix(front, [0, 0, 0], 0.78), mix(front, [0, 0, 0], 0.4), front, mix(front, [255, 255, 255], 0.8)] : (() => { const [low, high] = [ground, front].sort((a, b) => light(a) - light(b)); return [deep, mix(low, deep, light(low) > 150 ? 0.3 : 0), mix(high, pale, 0.18), pale]; })(); inks.sort((a, b) => light(a) - light(b));
    const step = (v, e) => clamp((v - e) / 7 + 0.5), wide = Math.max(a2 - a1, 26) * 0.55; for (let i = 0; i < n * n; i++) { if (inside[i] <= 0) continue; const x = i % n, y = Math.floor(i / n), l = there[i] ? soft[i] : light([src[i * 4], src[i * 4 + 1], src[i * 4 + 2]]), dot = Math.cos((x + y) / size * Math.PI) * Math.cos((x - y) / size * Math.PI) * wide; let c = inks[0]; c = mix(c, inks[1], step(l, a1)); c = mix(c, inks[2], step(l + dot, a2)); c = mix(c, inks[3], step(l, a3)); put(i, c, clamp(inside[i] - 0.6)); }
    q.putImageData(made, 0, 0); return out;
  }

  const size = cells[layer.detail] ?? cells.medium, w = Math.floor(n / size), off = Math.floor((n - w * size) / 2), cell = Array.from({ length: w * w }, () => undefined), full = [];
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { let r = 0, gg = 0, b = 0, m = 0; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const k = (off + j * size + y) * n + off + i * size + x; if (!solid(k)) continue; r += src[k * 4]; gg += src[k * 4 + 1]; b += src[k * 4 + 2]; m++; } if (m < size * size * 0.45) continue; let c = [r / m, gg / m, b / m]; const l = light(c); c = c.map((v) => Math.max(0, Math.min(255, ((l + (v - l) * 1.3) - 128) * 1.15 + 128))); cell[j * w + i] = c; full.push(c); }
  if (!full.length) return image; const inks = layer.colours === 'title' ? [ground, front, third, pale, deep] : layer.colours === 'grey' ? [[20, 20, 24], [88, 88, 94], [160, 160, 166], [245, 244, 240]] : fewer(full, 12), line = mix(deep, [0, 0, 0], 0.4), shape = new Uint8Array(n * n);
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const at = j * w + i, own = cell[at], beside = !own && ((i && cell[at - 1]) || (i < w - 1 && cell[at + 1]) || (j && cell[at - w]) || (j < w - 1 && cell[at + w])); if (!own && !beside) continue; const c = own ? inks[nearest(inks, own)] : line; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const k = (off + j * size + y) * n + off + i * size + x; put(k, c); shape[k] = 1; } }
  // Its edge follows the pixels, and is never smaller than it was.
  const away = distance(shape, n), rim = Float32Array.from(away, (d) => clamp(8.5 - d)), round = blur(rim, n, 2), outside = reached(n, (i) => round[i] < 0.5); for (let i = 0; i < n * n; i++) p[i * 4 + 3] = Math.max(src[i * 4 + 3], outside[i] ? clamp((round[i] - 0.4) * 4.5) * 255 : 255);
  q.putImageData(made, 0, 0); return out;
}
