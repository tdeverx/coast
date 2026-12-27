// Days in a row, without anything that shames whoever misses one. A film here is a day or a week: `much` is how much was watched, 0 is nothing.
import { pin } from '../../coastal/elements/leaning';
import { TURN, clamp, cover, mix, rgb, seed, soft, type Scene, type View } from './pens';

const bright = (tone: number[], much = 1) => { const top = Math.max(...tone, 1), low = Math.min(...tone); return tone.map((c) => clamp((((c - low * 0.55) / (top - low * 0.55)) * 235 + 20) * much, 0, 255)); };

/** A cut through a tree: a ring for each week, as thick as there was watched, in the colour of what it was. The newest is on the outside. */
export const rings = (): Scene => {
  let on = -1, last = -1, light: number[] = [];
  const middle = ({ w, h, end }: View) => ({ x: (w - end) / 2, y: h * 1.16 });
  const places = ({ w, h, films, end }: View) => { const far = Math.hypot((w - end) / 2, h * 1.16) * 1.06, first = h * 0.2, sum = films.reduce((n, one) => n + 0.3 + (one.much ?? 0), 0); let at = first; return films.map((one) => { const thick = ((0.3 + (one.much ?? 0)) / sum) * (far - first), from = at; at += thick; return { from, thick }; }); };
  /** Not one ring is quite round, and each follows the one inside it. */
  const bend = (angle: number, i: number) => 1 + 0.012 * Math.sin(angle * 3 + i * 0.05) + 0.007 * Math.sin(angle * 7 + 1.4 + i * 0.06) + 0.004 * Math.sin(angle * 13 + i * 0.12);
  return {
    busy: () => light.some((one) => one > 0.01),
    step: (view, hand, dt) => { const { x, y } = middle(view), all = places(view), angle = Math.atan2(hand.y - y, hand.x - x), r = Math.hypot(hand.x - x, hand.y - y); if (light.length !== all.length) light = all.map(() => 0); on = hand.near > 0.3 ? all.findIndex(({ from, thick }, i) => { const much = bend(angle, i); return r > from * much && r <= (from + thick) * much; }) : -1; if (on >= 0) last = on; light = light.map((one, i) => one + ((i === on ? 1 : 0) - one) * Math.min(1, dt * 9)); return last >= 0 ? last : all.length - 1; },
    draw: (view, hand) => {
      const { pen, w, h, films, corner } = view, { x, y } = middle(view), all = places(view), rest = 1 - soft(hand.near) * (on >= 0 ? 0.5 : 0); pen.clearRect(0, 0, w, h);
      all.forEach(({ from, thick }, i) => {
        const film = films[i]!, much = light[i] ?? 0, quiet = !film.much, tone = quiet ? [120, 124, 140] : bright(film.tone), gap = Math.min(3, thick * 0.3), shown = mix(rest, 1, much), start = Math.PI * 0.98, stop = Math.PI * 2.02, STEPS = 150; pen.beginPath();
        for (let k = 0; k <= STEPS; k++) { const a = mix(start, stop, k / STEPS), r = (from + gap / 2) * bend(a, i); pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } for (let k = STEPS; k >= 0; k--) { const a = mix(start, stop, k / STEPS), r = (from + thick - gap / 2 + much * 1.5) * bend(a, i); pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } pen.closePath();
        const fill = pen.createRadialGradient(x, y, from, x, y, from + thick), k = quiet ? 0.28 : 0.52 + much * 0.48; fill.addColorStop(0, rgb(tone, shown, k * 0.6)); fill.addColorStop(1, rgb(tone, shown, k)); pen.fillStyle = fill; pen.fill();
      });
      const dusk = pen.createLinearGradient(0, 0, 0, h * 0.5); for (let i = 0; i <= 6; i++) dusk.addColorStop(i / 6, `rgba(0,0,0,${soft(1 - i / 6)})`); pen.fillStyle = dusk; pen.fillRect(0, 0, w, h * 0.5);
      // What it was, where the ring is touched.
      const film = films[on]; if (on >= 0 && film?.much && film.poster) { const much = soft(light[on]!), high = h * 0.42 * (0.9 + 0.1 * much), broad = high / 1.5; pen.globalAlpha = much; pen.save(); pen.shadowColor = 'rgba(0,0,0,.6)'; pen.shadowBlur = 30; pen.restore(); pin(pen, { x: clamp(hand.x + 22, 12, w - view.end - broad - 12), y: clamp(hand.y - high / 2, 8, h - high - 8), width: broad, height: high }, corner * 2, film.poster); pen.globalAlpha = 1; }
    },
    press: () => (on >= 0 ? on : undefined),
  };
};

/** A string of lamps, one for each evening. Each burns in the colours of what was on. A dark one is only dark, the string goes on. */
export const lights = (): Scene => {
  type Lamp = { a: number; v: number; up: number }; let lamps: Lamp[] = [], on = -1, last = -1, time = 0, back = 0, shown = 0, was = 0, lit = 0, lighting = false;
  const string = ({ w, h, films, end }: View) => { const room = w - end, spans = Math.max(1, Math.round(room / 520)), long = room / spans, down = (x: number) => { const t = (((x / long) % 1) + 1) % 1; return h * 0.12 + h * 0.2 * (1 - (2 * t - 1) ** 2); }; return { spans, long, down, all: films.map((_, i) => { const x = ((i + 0.5) / films.length) * room; return { x, y: down(x) }; }), size: Math.min(h * 0.085, (room / films.length) * 0.36) }; };
  return {
    busy: () => lamps.some((one) => Math.abs(one.v) > 0.01 || Math.abs(one.a) > 0.004 || one.up > 0.01) || back > 0.01 || (lighting && lit < 1),
    step: (view, hand, dt) => {
      const { all, size } = string(view), { films } = view; if (lamps.length !== all.length) lamps = all.map(() => ({ a: 0, v: 0, up: 0 })); time += dt; if (lighting) lit = Math.min(1, lit + dt / 1.1); const rush = hand.near > 0.3 ? clamp((hand.x - was) / dt / 1400, -1.6, 1.6) : 0; was = hand.x; on = -1;
      if (hand.near > 0.3) { let best = Infinity; all.forEach((one, i) => { const far = Math.hypot(one.x - hand.x, (one.y + size * 2 - hand.y) * 0.35); if (far < best) { best = far; on = i; } }); }
      if (on >= 0) last = on; lamps.forEach((one, i) => { const far = Math.abs(all[i]!.x - hand.x); one.v += rush * Math.max(0, 1 - far / (size * 5)) * dt * 26; one.v += -one.a * 34 * dt; one.v *= 1 - Math.min(1, dt * 1.7); one.a = clamp(one.a + one.v * dt, -0.9, 0.9); one.up += ((i === on ? 1 : 0) - one.up) * Math.min(1, dt * 7); });
      const has = on >= 0 && (films[on]!.much || (on === films.length - 1 && lit > 0.5)); if (has && on !== shown) { back = Math.max(0, back - dt * 5); if (back < 0.05) shown = on; } else back += ((has ? 1 : 0) - back) * Math.min(1, dt * 4); return last >= 0 ? last : films.length - 1;
    },
    draw: (view) => {
      const { pen, w, h, films } = view, { all, size, down, long, spans } = string(view), sky = pen.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#000'); sky.addColorStop(0.6, '#0c1022'); sky.addColorStop(1, '#2a2440'); pen.fillStyle = sky; pen.fillRect(0, 0, w, h);
      if (back > 0.01 && films[shown]?.soft) { pen.globalAlpha = back * 0.5; const x = all[shown]!.x; pen.drawImage(films[shown]!.soft!, x - h * 1.7, -h * 0.35, h * 3.4, h * 1.9); pen.globalAlpha = 1; const away = pen.createLinearGradient(0, 0, 0, h * 0.25); away.addColorStop(0, '#000'); away.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = away; pen.fillRect(0, 0, w, h * 0.25); }
      // Roofs, far off.
      pen.fillStyle = '#05060c'; pen.beginPath(); pen.moveTo(0, h); for (let i = 0, x = 0; x < w; i++) { const wide = h * (0.16 + seed(i) * 0.2), y = h * (0.86 - seed(i + 40) * 0.12); if (seed(i + 80) > 0.5) { pen.lineTo(x, y + h * 0.05); pen.lineTo(x + wide / 2, y - h * 0.03); pen.lineTo(x + wide, y + h * 0.05); } else { pen.lineTo(x, y); pen.lineTo(x + wide, y); } x += wide; } pen.lineTo(w, h); pen.fill();
      for (let i = 0; i <= spans; i++) { pen.fillStyle = '#0a0b14'; pen.fillRect(i * long - 3, h * 0.1, 6, h); }
      pen.strokeStyle = '#3a3d52'; pen.lineWidth = 2; pen.beginPath(); for (let x = 0; x <= w; x += 6) x ? pen.lineTo(x, down(x)) : pen.moveTo(x, down(x)); pen.stroke();
      const burns = films.map((film, i) => (i === films.length - 1 ? lit : film.much ? 1 : 0)), at = all.map((one, i) => { const { a = 0, up = 0 } = lamps[i] ?? {}, drop = size * (1.75 + up * 0.25); return { x: one.x + Math.sin(a) * drop, y: one.y + Math.cos(a) * drop, r: size * (1 + up * 0.22), up }; });
      pen.globalCompositeOperation = 'lighter'; at.forEach(({ x, y, r, up }, i) => { if (!burns[i]) return; const tone = bright(films[i]!.tone), far = r * (3.6 + up), light = pen.createRadialGradient(x, y, 0, x, y, far); for (let k = 0; k <= 6; k++) light.addColorStop(k / 6, rgb(tone, burns[i]! * (0.4 + up * 0.25) * soft(1 - k / 6) ** 1.4)); pen.fillStyle = light; pen.fillRect(x - far, y - far, far * 2, far * 2); }); pen.globalCompositeOperation = 'source-over';
      at.forEach(({ x, y, r, up }, i) => {
        const film = films[i]!, a = lamps[i]?.a ?? 0, much = burns[i]!; pen.save(); pen.translate(all[i]!.x, all[i]!.y); pen.rotate(-a); pen.fillStyle = '#23263a'; pen.fillRect(-1, 0, 2, size * 0.5); pen.fillRect(-r * 0.3, size * 0.4, r * 0.6, size * 0.42); pen.restore();
        pen.save(); pen.beginPath(); pen.arc(x, y, r, 0, TURN); pen.clip(); pen.fillStyle = '#10121e'; pen.fillRect(x - r, y - r, r * 2, r * 2);
        if (much) { pen.globalAlpha = much; if (film.full) cover(pen, film.full, x - r, y - r, r * 2, r * 2); const core = pen.createRadialGradient(x, y, 0, x, y, r); core.addColorStop(0, rgb([255, 246, 226], 0.5 - up * 0.3)); core.addColorStop(1, rgb(bright(film.tone), 0.3 - up * 0.2)); pen.fillStyle = core; pen.fillRect(x - r, y - r, r * 2, r * 2); pen.globalAlpha = 1; }
        pen.restore(); const today = i === films.length - 1 && !much; pen.strokeStyle = today ? `rgba(241,243,247,${0.75 + Math.sin(time * 3) * 0.2})` : `rgba(255,255,255,${much ? 0.25 : 0.16 + up * 0.3})`; pen.lineWidth = today ? 2 : 1; if (today) pen.setLineDash([4, 5]); pen.beginPath(); pen.arc(x, y, r - 1, 0, TURN); pen.stroke(); pen.setLineDash([]);
      });
    },
    did: (which) => lighting && which === lamps.length - 1,
    press: ({ films }) => { if (on === films.length - 1 && lit < 1) { lighting = true; return true; } return on >= 0 && films[on]!.much ? on : undefined; },
  };
};

/** It gets a leaf for every day something was watched and a flower for what was finished. It never loses any: a day without is a longer piece of stem. */
export const vine = (): Scene => {
  let on = -1, last = -1, time = 0, up: number[] = [], sway = 0;
  const stem = ({ w, h, end }: View, t: number) => { const room = w - end; return { x: t * (room + 40) - 20, y: h * (0.5 + 0.13 * Math.sin(t * 9.2 + 0.4) + 0.06 * Math.sin(t * 21 + 1)) + Math.sin(time * 0.8 + t * 8) * sway * h * 0.008 }; };
  const all = (view: View) => { const many = view.films.length; return view.films.map((film, i) => { const t = 0.03 + (i / many) * 0.94, here = stem(view, t), next = stem(view, t + 0.004), along = Math.atan2(next.y - here.y, next.x - here.x), side = i % 2 ? 1 : -1; return { ...here, a: along + side * (0.95 + seed(i + 3) * 0.35), side, long: Math.min(view.h * 0.23, ((view.w - view.end) / many) * 2.5) * (0.72 + 0.28 * clamp((film.much ?? 0) / 3)) }; }); };
  const leaf = (pen: CanvasRenderingContext2D, long: number) => { const wide = long * 0.36; pen.beginPath(); pen.moveTo(0, 0); pen.bezierCurveTo(long * 0.18, -wide * 1.15, long * 0.68, -wide * 1.05, long, 0); pen.bezierCurveTo(long * 0.68, wide * 1.05, long * 0.18, wide * 1.15, 0, 0); pen.closePath(); };
  return {
    busy: () => up.some((one) => one > 0.01) || sway > 0.02,
    step: (view, hand, dt) => { time += dt; sway += ((hand.near > 0.3 ? 1 : 0) - sway) * Math.min(1, dt * 2); const spots = all(view); if (up.length !== spots.length) up = spots.map(() => 0); on = -1; if (hand.near > 0.3) { let best = view.h * 0.3; spots.forEach((one, i) => { const far = Math.hypot(one.x + Math.cos(one.a) * one.long * 0.55 - hand.x, one.y + Math.sin(one.a) * one.long * 0.55 - hand.y); if (view.films[i]!.much !== 0 && far < best) { best = far; on = i; } }); } if (on >= 0) last = on; up = up.map((one, i) => one + ((i === on ? 1 : 0) - one) * Math.min(1, dt * 8)); return last >= 0 ? last : spots.length - 1; },
    draw: (view, hand) => {
      const { pen, w, h, films, corner } = view, spots = all(view); pen.clearRect(0, 0, w, h); const STEPS = 160; pen.lineCap = 'round';
      if (on >= 0 && films[on]!.soft) { pen.globalAlpha = up[on]! * 0.35; const one = spots[on]!; pen.drawImage(films[on]!.soft!, one.x - h * 0.9, 0, h * 1.8, h); pen.globalAlpha = 1; }
      for (let i = 0; i < STEPS; i++) { const from = stem(view, i / STEPS), to = stem(view, (i + 1) / STEPS); pen.strokeStyle = `rgb(${mix(70, 132, i / STEPS)},${mix(84, 172, i / STEPS)},${mix(66, 104, i / STEPS)})`; pen.lineWidth = mix(h * 0.02, h * 0.007, i / STEPS); pen.beginPath(); pen.moveTo(from.x, from.y); pen.lineTo(to.x, to.y); pen.stroke(); }
      const order = spots.map((_, i) => i).sort((a, b) => (up[a] ?? 0) - (up[b] ?? 0));
      for (const i of order) { const one = spots[i]!, film = films[i]!, much = up[i] ?? 0, long = one.long * (1 + much * 0.35), a = one.a + Math.sin(time * 1.3 + i) * 0.05 * sway;
        if (!film.much) { if (i === films.length - 1) { pen.save(); pen.translate(one.x, one.y); pen.rotate(a); leaf(pen, long * 0.6); pen.setLineDash([4, 5]); pen.strokeStyle = 'rgba(241,243,247,.8)'; pen.lineWidth = 2; pen.stroke(); pen.setLineDash([]); pen.restore(); } continue; }
        const tone = bright(film.tone), bloom = film.much >= 3; pen.save(); pen.translate(one.x, one.y); pen.rotate(a);
        if (bloom) { pen.strokeStyle = '#6d8f58'; pen.lineWidth = h * 0.007; pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(long * 0.6, 0); pen.stroke(); pen.translate(long * 0.75, 0); for (let k = 0; k < 6; k++) { pen.save(); pen.rotate((k / 6) * TURN + much * 0.4); leaf(pen, long * 0.52); const petal = pen.createLinearGradient(0, 0, long * 0.52, 0); petal.addColorStop(0, rgb(tone, 1, 0.45)); petal.addColorStop(1, rgb(tone)); pen.fillStyle = petal; pen.fill(); pen.restore(); } pen.rotate(-a); if (film.full) { const r = long * 0.24; pen.beginPath(); pen.arc(0, 0, r, 0, TURN); pen.clip(); cover(pen, film.full, -r, -r, r * 2, r * 2); } }
        else { leaf(pen, long); pen.save(); pen.clip(); if (film.full) { pen.rotate(-a); const mx = Math.cos(a) * long * 0.5, my = Math.sin(a) * long * 0.5, r = long * 0.55; cover(pen, film.full, mx - r * 1.78, my - r, r * 3.56, r * 2); pen.rotate(a); } pen.fillStyle = rgb(tone, 0.34 - much * 0.28); pen.fillRect(-2, -long, long * 1.1, long * 2); pen.restore(); pen.strokeStyle = 'rgba(255,255,255,.28)'; pen.lineWidth = 1.2; pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(long * 0.92, 0); pen.stroke(); }
        pen.restore();
      }
      void hand; void corner; void pin;
    },
    press: ({ films }) => (on >= 0 && films[on]!.much ? on : undefined),
  };
};
