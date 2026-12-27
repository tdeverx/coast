// Friends on the page of a title: drifting, on one sofa, and behind their windows. `tall` is someone's face, `wide` what they watch.
import { cornered, pin } from '../../coastal/elements/leaning';
import { TURN, clamp, cover, mix, rgb, seed, soft, type Loaded, type Scene, type View } from './pens';

/** Someone's face in a circle, or the first letter of their name. */
const face = (pen: CanvasRenderingContext2D, one: Loaded, x: number, y: number, r: number, dark = 0) => {
  pen.save(); pen.beginPath(); pen.arc(x, y, r, 0, TURN); pen.clip();
  if (one.poster) pen.drawImage(one.poster, x - r, y - r, r * 2, r * 2);
  else { pen.fillStyle = rgb(one.tone, 1, 0.55); pen.fillRect(x - r, y - r, r * 2, r * 2); pen.fillStyle = '#f1f3f7'; pen.font = `800 ${r * 0.9}px Inter, system-ui, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(one.name[0]!, x, y + r * 0.05); }
  if (dark) { pen.fillStyle = `rgba(0,0,0,${dark})`; pen.fillRect(x - r, y - r, r * 2, r * 2); } pen.restore();
};
const glow = (pen: CanvasRenderingContext2D, tone: number[], x: number, y: number, r: number, much: number) => { const light = pen.createRadialGradient(x, y, 0, x, y, r); for (let i = 0; i <= 6; i++) light.addColorStop(i / 6, rgb(tone, much * soft(1 - i / 6))); pen.fillStyle = light; pen.fillRect(x - r, y - r, r * 2, r * 2); };

/** The more they loved it, the larger they are. They float where they are and make way for each other, and one can be taken and thrown. */
export const drift = (): Scene => {
  type Body = { x: number; y: number; hx: number; hy: number; vx: number; vy: number; r: number; up: number }; let all: Body[] = [], wide = 0, time = 0, held = -1, last = { x: 0, y: 0 }, on = 0, wake = 0;
  const make = ({ w, h, films, end }: View) => { if (all.length && wide === w) return; wide = w; const room = w - end - 48, sum = films.reduce((n, one) => n + (one.much ?? 1), 0); let along = 24; all = films.map((one, i) => { const share = ((one.much ?? 1) / sum) * room, r = Math.min(h * 0.3, h * 0.1 * (one.much ?? 1) ** 0.8, share * 0.56), x = along + share / 2, y = h * (i % 2 ? 0.7 : 0.4) + (seed(i + 4) - 0.5) * h * 0.1; along += share; return { x, y, hx: x, hy: y, vx: 0, vy: 0, r, up: 0 }; }); };
  const under = (x: number, y: number) => all.findIndex((one) => Math.hypot(one.x - x, one.y - y) < one.r);
  return {
    busy: () => wake > 0.02,
    step: (view, hand, dt) => {
      make(view); time += dt * hand.near; const { h } = view, w = view.w - view.end; wake = Math.max(hand.near, wake - dt * 0.5);
      if (held >= 0) { const one = all[held]!; one.vx = mix(one.vx, (hand.x - last.x) / dt, 0.3); one.vy = mix(one.vy, (hand.y - last.y) / dt, 0.3); one.x = hand.x; one.y = hand.y; }
      const at = held >= 0 ? held : hand.near > 0.3 ? under(hand.x, hand.y) : -1; if (at >= 0) on = at;
      all.forEach((one, i) => {
        one.up += ((i === at ? 1 : 0) - one.up) * Math.min(1, dt * 8);
        if (i !== held) { const tx = one.hx + Math.sin(time * 0.5 + i * 2.1) * h * 0.03, ty = one.hy + Math.cos(time * 0.42 + i * 1.7) * h * 0.045; one.vx += (tx - one.x) * dt * 2.2; one.vy += (ty - one.y) * dt * 2.2; one.vx *= 1 - Math.min(1, dt * 1.5); one.vy *= 1 - Math.min(1, dt * 1.5); one.x += one.vx * dt; one.y += one.vy * dt; one.x = clamp(one.x, one.r + 8, w - one.r - 8); one.y = clamp(one.y, one.r * 1.35, h - one.r * 1.35); }
        for (let j = i + 1; j < all.length; j++) { const two = all[j]!, dx = two.x - one.x, dy = two.y - one.y, far = Math.hypot(dx, dy) || 1, least = (one.r + two.r) * 1.05; if (far >= least) continue; const nx = dx / far, ny = dy / far, push = (least - far) / 2, hit = Math.min(0, (two.vx - one.vx) * nx + (two.vy - one.vy) * ny) * 0.9; if (i !== held) { one.x -= nx * push; one.y -= ny * push; one.vx += nx * hit; one.vy += ny * hit; } if (j !== held) { two.x += nx * push; two.y += ny * push; two.vx -= nx * hit; two.vy -= ny * hit; } }
      });
      last = { x: hand.x, y: hand.y }; return on;
    },
    draw: (view) => { make(view); const { pen, w, h, films } = view; pen.clearRect(0, 0, w, h); all.forEach((one, i) => glow(pen, films[i]!.tone, one.x, one.y, one.r * 1.7, 0.28 + one.up * 0.3)); all.forEach((one, i) => face(pen, films[i]!, one.x, one.y, one.r * (1 + one.up * 0.05))); },
    press: (_, x, y) => { held = under(x, y); last = { x, y }; return held >= 0 ? held : undefined; },
    drop: () => { held = -1; },
  };
};

/** Who would like to watch it with you sits there already. A free seat is an invite. The first is the title itself, on the wall. */
export const sofa = (): Scene => {
  let fell: number[] = [], time = 0, on = 1, lit = -1; const SEATS = 5;
  const spots = ({ w, h, end }: View) => { const wide = Math.min(w - end - 48, h * 2.35), x = (w - end - wide) / 2, arm = wide * 0.07, one = (wide - 2 * arm) / SEATS; return { x, wide, arm, one, top: h * 0.5, seat: h * 0.8, foot: h * 0.955, r: Math.min(one * 0.27, h * 0.115) }; };
  const seated = (view: View) => { if (!fell.length) fell = view.films.slice(1).map((one) => (one.much ? 1 : 0)); return fell; };
  const seatAt = (view: View, x: number, y: number) => { const { x: from, arm, one, top, foot, r } = spots(view), at = Math.floor((x - from - arm) / one); return at >= 0 && at < SEATS && y > top - r * 1.7 && y < foot ? at : -1; };
  return {
    busy: () => fell.some((one) => one > 0 && one < 1),
    step: (view, hand, dt) => { seated(view); time += dt * hand.near; fell = fell.map((one) => (one > 0 ? Math.min(1, one + dt / 0.9) : 0)); lit = hand.near > 0.3 ? seatAt(view, hand.x, hand.y) : -1; if (lit >= 0) on = lit + 1; return on; },
    draw: (view) => {
      seated(view); const { pen, w, h, films, corner } = view, { x, wide, arm, one, top, seat, foot, r } = spots(view), show = films[0]!, flick = 1 + Math.sin(time * 9) * 0.05 + Math.sin(time * 3.7) * 0.06, mid = x + wide / 2, tone = show.tone;
      pen.fillStyle = '#000'; pen.fillRect(0, 0, w, h);
      // The light of what is on falls on the wall and the floor.
      if (show.soft) { pen.globalAlpha = 0.5 * flick; pen.drawImage(show.soft, mid - h * 1.9, -h * 0.35, h * 3.8, h * 1.7); pen.globalAlpha = 1; } glow(pen, tone, mid, h * 1.02, h * 1.2, 0.22 * flick);
      // The poster over the sofa.
      if (show.full) { const high = h * 0.34, broad = high * 1.78, spot = { x: mid - broad / 2, y: h * 0.035, width: broad, height: high }; pen.save(); pen.shadowColor = 'rgba(0,0,0,.7)'; pen.shadowBlur = h * 0.05; pen.shadowOffsetY = h * 0.015; cornered(pen, spot, corner * 2); pen.fillStyle = '#000'; pen.fill(); pen.restore(); pin(pen, spot, corner * 2, show.full); }
      const cloth = (y: number, y2: number, up: number, down: number) => { const fill = pen.createLinearGradient(0, y, 0, y2), of = (n: number) => rgb([26 + tone[0] * n * flick, 26 + tone[1] * n * flick, 34 + tone[2] * n * flick]); fill.addColorStop(0, of(up)); fill.addColorStop(1, of(down)); return fill; };
      pen.fillStyle = 'rgba(0,0,0,.6)'; pen.beginPath(); pen.ellipse(mid, foot + h * 0.012, wide * 0.53, h * 0.028, 0, 0, TURN); pen.fill();
      for (let i = 0; i < SEATS; i++) { cornered(pen, { x: x + arm + i * one + 2, y: top, width: one - 4, height: seat - top + h * 0.05 }, corner * 1.6); pen.fillStyle = cloth(top, seat, i === lit ? 0.42 : 0.3, 0.12); pen.fill(); }
      films.slice(1).forEach((who, i) => {
        const cx = x + arm + (i + 0.5) * one, cy = top + r * 0.35, t = fell[i]!, drop = t < 0.55 ? (1 - (t / 0.55) ** 2) * -h * 0.75 : -Math.abs(Math.sin(((t - 0.55) / 0.45) * TURN)) * (1 - t) * h * 0.12, y = cy + (t ? drop : 0);
        if (!t) { pen.strokeStyle = `rgba(241,243,247,${i === lit ? 0.9 : 0.4})`; pen.lineWidth = 2; pen.setLineDash([5, 6]); pen.beginPath(); pen.arc(cx, cy, r * 0.86, 0, TURN); pen.stroke(); pen.setLineDash([]); pen.lineCap = 'round'; pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(cx - r * 0.25, cy); pen.lineTo(cx + r * 0.25, cy); pen.moveTo(cx, cy - r * 0.25); pen.lineTo(cx, cy + r * 0.25); pen.stroke(); return; }
        // Shoulders, under a blanket.
        pen.beginPath(); pen.moveTo(cx - r * 1.5, seat + h * 0.02); pen.bezierCurveTo(cx - r * 1.5, y + r * 1.0, cx - r * 0.7, y + r * 0.95, cx, y + r * 0.95); pen.bezierCurveTo(cx + r * 0.7, y + r * 0.95, cx + r * 1.5, y + r * 1.0, cx + r * 1.5, seat + h * 0.02); pen.closePath(); const wrap = pen.createLinearGradient(0, y + r, 0, seat); wrap.addColorStop(0, rgb(who.tone, 1, 0.85)); wrap.addColorStop(1, rgb(who.tone, 1, 0.32)); pen.fillStyle = wrap; pen.fill(); face(pen, who, cx, y, r * (i === lit ? 1.06 : 1));
      });
      for (let i = 0; i < SEATS; i++) { cornered(pen, { x: x + arm + i * one + 1, y: seat, width: one - 2, height: h * 0.075 }, corner); pen.fillStyle = cloth(seat, seat + h * 0.075, 0.46, 0.2); pen.fill(); }
      cornered(pen, { x: x + arm * 0.5, y: seat + h * 0.07, width: wide - arm, height: foot - seat - h * 0.07 }, corner * 0.6); pen.fillStyle = cloth(seat, foot, 0.18, 0.03); pen.fill();
      for (const side of [x, x + wide - arm * 1.1]) { cornered(pen, { x: side, y: top + (seat - top) * 0.5, width: arm * 1.1, height: foot - top - (seat - top) * 0.5 }, corner * 1.4); pen.fillStyle = cloth(top + h * 0.1, foot, 0.44, 0.07); pen.fill(); }
    },
    press: (view, x, y) => { const at = seatAt(view, x, y); if (at < 0) return undefined; if (!fell[at]) { fell[at] = 0.001; return true; } return at + 1; },
    did: (which) => which > 0 && fell[which - 1]! > 0,
    go: (view) => { fell = seated(view).map((one, i) => one || 0.001 + i * 0.0001); },
  };
};

/** Everyone is at home, and every window has the light of what is on there. Close by, it can be seen. */
export const house = (): Scene => {
  let near: number[] = [], on = 0, time = 0;
  const street = ({ w, h, films, end }: View) => {
    const many = films.length, one = (w - end) / many; 
    const high = Math.min(h * 0.31, one * 0.62), wide = high * 1.32, windows = films.map((_, i) => ({ x: (i + 0.5) * one + (i % 2 ? 0.02 : -0.02) * one - wide / 2, y: h * [0.44, 0.27, 0.5, 0.34, 0.46, 0.3][i % 6]!, width: wide, height: high })); return { windows };
  };
  return {
    busy: () => near.some((one) => one > 0.01),
    step: (view, hand, dt) => { time += dt * hand.near; const { windows } = street(view); if (near.length !== windows.length) near = windows.map(() => 0); let at = -1; if (hand.near > 0.3) { at = Math.max(0, windows.map((one) => Math.hypot(one.x + one.width / 2 - hand.x, (one.y + one.height / 2 - hand.y) * 0.6)).reduce((best, far, i, all) => (far < all[best]! ? i : best), 0)); on = at; } near = near.map((one, i) => one + ((i === at ? 1 : 0) - one) * Math.min(1, dt * 6)); return on; },
    draw: (view) => {
      const { pen, w, h, films, corner } = view, { windows } = street(view), sky = pen.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#000'); sky.addColorStop(1, '#141a33'); pen.fillStyle = sky; pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { pen.fillStyle = `rgba(255,255,255,${0.12 + seed(i + 60) * 0.4})`; pen.beginPath(); pen.arc(seed(i) * w, seed(i + 300) * h * 0.4, 0.4 + seed(i + 90) * 0.9, 0, TURN); pen.fill(); }
      // One long house front: each home its own height, its own roof, all of it dark.
      const one = (w - view.end) / films.length;
      [...films, undefined, undefined].forEach((_, i) => {
        const x = i * one, spot = windows[i % films.length]!, roof = spot.y - h * (0.13 + seed(i + 5) * 0.05), wall = pen.createLinearGradient(0, roof, 0, h), base = 20 + seed(i + 31) * 9; wall.addColorStop(0, `rgb(${base},${base + 2},${base + 12})`); wall.addColorStop(1, `rgb(${base * 0.4},${base * 0.4},${base * 0.6})`); pen.fillStyle = wall; pen.beginPath();
        if (i % 3 === 1) { pen.moveTo(x, h); pen.lineTo(x, roof + h * 0.03); pen.lineTo(x + one / 2, roof - h * 0.11); pen.lineTo(x + one + 1, roof + h * 0.03); pen.lineTo(x + one + 1, h); } else { const step = i % 3 ? h * 0.05 : 0; pen.moveTo(x, h); pen.lineTo(x, roof + step); pen.lineTo(x + one * 0.24, roof + step); pen.lineTo(x + one * 0.24, roof); pen.lineTo(x + one * 0.76, roof); pen.lineTo(x + one * 0.76, roof + step); pen.lineTo(x + one + 1, roof + step); pen.lineTo(x + one + 1, h); } pen.fill();
        if (i % 3 !== 1) { pen.fillRect(x + one * 0.62, roof - h * 0.05, one * 0.07, h * 0.06); }
        // The other windows on that front: nobody up any more, or a lamp.
        for (let k = 0; k < 8; k++) { const small = h * 0.075, wx = x + one * (0.13 + (k % 4) * 0.205), wy = spot.y + spot.height + h * (0.07 + Math.floor(k / 4) * 0.13); if (wy + small > h * 0.97) continue; const warm = seed(i * 9 + k) > 0.8; pen.fillStyle = warm ? 'rgba(255,206,140,.5)' : 'rgba(150,170,220,.07)'; pen.fillRect(wx, wy, small * 0.72, small); }
      });
      films.forEach((who, i) => {
        const spot = windows[i]!, much = near[i] ?? 0, flick = 1 + Math.sin(time * 8 + i * 2) * 0.06, grow = 1 + much * 0.16, box = { x: spot.x + spot.width / 2 * (1 - grow), y: spot.y + spot.height / 2 * (1 - grow), width: spot.width * grow, height: spot.height * grow };
        glow(pen, who.tone, spot.x + spot.width / 2, spot.y + spot.height / 2, spot.width * 1.25, (0.34 + much * 0.3) * flick);
        pen.save(); cornered(pen, box, corner * 0.6); pen.clip(); pen.fillStyle = rgb(who.tone, 1, 0.8); pen.fill(); if (who.soft) { pen.filter = 'none'; cover(pen, who.soft, box.x - box.width * 0.3, box.y - box.height * 0.3, box.width * 1.6, box.height * 1.6); } if (who.full && much > 0.01) { pen.globalAlpha = soft(much); cover(pen, who.full, box.x, box.y, box.width, box.height); pen.globalAlpha = 1; }
        // Whoever lives there stands in front of the light, dark until you come close.
        const r = box.height * 0.2, cx = box.x + box.width * (i % 2 ? 0.76 : 0.24), cy = box.y + box.height * 0.8, body = rgb([10, 11, 18], 1 - much); pen.fillStyle = body; pen.beginPath(); pen.ellipse(cx, cy + r * 2.0, r * 1.8, r * 1.15, 0, 0, TURN); pen.fill(); face(pen, who, cx, cy, r, 0.9 * (1 - much)); pen.restore();
        // Its bars, which are gone when you look in.
        pen.strokeStyle = `rgba(12,13,24,${1 - much})`; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(box.x + box.width / 2, box.y); pen.lineTo(box.x + box.width / 2, box.y + box.height); pen.moveTo(box.x, box.y + box.height * 0.42); pen.lineTo(box.x + box.width, box.y + box.height * 0.42); pen.stroke();
      });
    },
    press: (view, x, y) => { const at = street(view).windows.findIndex((one) => x > one.x - 20 && x < one.x + one.width + 20 && y > one.y - 20 && y < one.y + one.height + 20); return at >= 0 ? at : undefined; },
  };
};
