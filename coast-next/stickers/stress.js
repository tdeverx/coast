// How many stickers a hero can hold. It fills one, measures, and fills it again with more. Nothing here is kept on any hero.
import * as THREE from 'three';
import { GRID } from './scene.js';
import { makeFlat } from './vinyl.js';

const middle = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0, frame = () => new Promise((done) => { requestAnimationFrame(done); });
/** The same ones every time, so two devices can be compared: title by title, each somewhere else and turned a little. */
export function many(n, titles, finishFor) {
  const all = titles.flatMap(({ kinds }, at) => kinds.map((kind) => `${at}/${kind}`)); let seed = 7; const any = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return Array.from({ length: n }, (_, i) => ({ id: all[i % all.length], finish: finishFor(all[i % all.length]), x: any() - 0.5, y: any() - 0.5, turn: (any() - 0.5) * 0.7 }));
}
/** How much of the hero is under stickers, and how many of them can still be told apart: at least a quarter of it is to be seen. */
export function covered(stickers) {
  const { w, h, size, maps, stuck } = stickers, step = size / 32, across = Math.ceil(w / step), down = Math.ceil(h / step), on = new Int32Array(across * down).fill(-1), full = [];
  const half = Math.ceil(0.75 * size / step);
  stuck.forEach((one, i) => { const map = maps.get(one.id); full[i] = 0; if (!map) return; const cx = Math.round((one.x + 0.5) * w / step), cy = Math.round((0.5 - one.y) * h / step), c = Math.cos(-one.turn) / 32, s = Math.sin(-one.turn) / 32;
    for (let y = -half; y <= half; y++) for (let x = -half; x <= half; x++) { const X = cx + x, Y = cy + y, px = x * c + y * s, py = -y * c + x * s, a = Math.floor((px + 0.5) * GRID), b = Math.floor((0.5 - py) * GRID); if (X < 0 || Y < 0 || X >= across || Y >= down || a < 0 || b < 0 || a >= GRID || b >= GRID || !map.full[b * GRID + a]) continue; on[Y * across + X] = i; full[i]++; } });
  const left = new Int32Array(stuck.length); let under = 0; for (const i of on) if (i >= 0) { left[i]++; under++; } return { share: under / on.length, seen: stuck.filter((_, i) => left[i] > full[i] / 4).length };
}
/** Lets the light wander over it for a while: how often a new picture came, how late the slowest in twenty were, and how long one takes to draw when nothing waits for the screen. */
async function look(stickers, ms) {
  const { renderer, scene, camera, shared } = stickers, gl = renderer.getContext(), pixel = new Uint8Array(4), gaps = [];
  const draw = (now) => { shared.lamp.value.set(Math.sin(now / 500), Math.cos(now / 700)); renderer.render(scene, camera); };
  // The first few are slow for reasons of their own: everything goes to the graphics chip once.
  for (let i = 0; i < 3; i++) { draw(i * 40); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); await frame(); } const begin = performance.now(); let last = await frame();
  while (performance.now() - begin < ms || gaps.length < 8) { draw(last); const now = await frame(); gaps.push(now - last); last = now; if (performance.now() - begin > ms * 4) break; }
  const cost = []; for (let i = 0; i < 9; i++) { const t = performance.now(); draw(t + i * 40); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); cost.push(performance.now() - t); if (performance.now() - begin > ms * 6) break; }
  return { fps: 1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length), late: gaps.toSorted((a, b) => a - b)[Math.floor(gaps.length * 0.95)] ?? 0, cost: middle(cost) };
}
/** A hero as others see it: without the sheets beside it. */
export function alone(stickers, on) { for (const pack of [...stickers.packs, stickers.gone]) if (pack) pack.group.visible = !on; if (!on) stickers.wake(); }
/** Takes the hero over, or gives it back. */
export function hold(stickers, on) { if (on) for (const one of [...stickers.live]) if (one.final || one.on === 'stuck' || one.on === 'land') stickers.keep(one); stickers.held = on; if (on) alone(stickers, true); stickers.veil.at = stickers.veil.to = 1; stickers.wall.veil.value = 1; stickers.wall.mesh.visible = true; if (on) { cancelAnimationFrame(stickers.frame); stickers.frame = 0; } else stickers.wake(); }
/** Opens a hero with these from nothing, all pressed into the one picture. */
export async function pressed(stickers, ones, ms = 1500) {
  const gl = stickers.renderer.getContext(); stickers.stuck = ones; const begin = performance.now(); await stickers.bake(); stickers.renderer.render(stickers.scene, stickers.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); const opens = performance.now() - begin;
  return { n: ones.length, opens, ...covered(stickers), ...(await look(stickers, ms)) };
}
/** The same hero with every sticker drawn by itself, every frame: what it would be without pressing. */
export async function apart(stickers, ones, ms = 1500) {
  const group = new THREE.Group(), made = []; stickers.scene.add(group); stickers.wall.mesh.visible = false; await stickers.need(ones);
  ones.forEach((one, i) => { const map = stickers.maps.get(one.id)?.map; if (!map) return; const flat = makeFlat(map, one.finish, stickers.size, stickers.shared, stickers.tint(one.id)); flat.mesh.position.set(one.x * stickers.w, one.y * stickers.h, 0); flat.mesh.rotation.z = one.turn; flat.mesh.renderOrder = i; made.push(flat); group.add(flat.mesh); });
  stickers.renderer.render(stickers.scene, stickers.camera); try { return await look(stickers, ms); } finally { group.removeFromParent(); for (const one of made) one.dispose(); stickers.spare(); stickers.wall.mesh.visible = true; }
}
