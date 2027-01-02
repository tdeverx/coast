// Every shape a sticker can have, by its genre or its theme. `r` is half of what it may take up.
const around = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * 2 * Math.PI - Math.PI / 2, i));
const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const shapes = {
  circle: (g, r) => { g.beginPath(); g.arc(0, 0, r * 0.94, 0, 7); },
  hexagon: (g, r) => { g.beginPath(); const p = around(6, (a) => [Math.cos(a) * r, Math.sin(a) * r]); for (let i = 0; i < 6; i++) { const m = [(p[i][0] + p[(i + 5) % 6][0]) / 2, (p[i][1] + p[(i + 5) % 6][1]) / 2]; if (!i) g.moveTo(...m); g.arcTo(...p[i], ...p[(i + 1) % 6], r * 0.12); } g.closePath(); },
  burst: (g, r) => poly(g, around(28, (a, i) => { const k = i % 2 ? 0.8 : 1; return [Math.cos(a) * r * k, Math.sin(a) * r * k]; })),
  badge: (g, r) => { g.beginPath(); for (let a = 0; a <= 2 * Math.PI + 0.01; a += 0.02) { const k = r * (0.92 + 0.045 * Math.cos(a * 16)); g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.closePath(); },
  star: (g, r) => { g.beginPath(); for (let a = 0; a <= 2 * Math.PI + 0.01; a += 0.02) { const k = r * (0.8 + 0.2 * Math.cos(a * 5)); g.lineTo(Math.cos(a - Math.PI / 2) * k, Math.sin(a - Math.PI / 2) * k); } g.closePath(); },
  heart: (g, r) => { g.beginPath(); for (let a = 0; a < 2 * Math.PI; a += 0.03) { const x = 16 * Math.sin(a) ** 3, y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)); g.lineTo(x * r / 16.6, (y - 2) * r / 16.6); } g.closePath(); },
  shield: (g, r) => { g.beginPath(); g.moveTo(-r * 0.8, -r * 0.8); g.quadraticCurveTo(-r * 0.4, -r * 0.78, 0, -r * 0.98); g.quadraticCurveTo(r * 0.4, -r * 0.78, r * 0.8, -r * 0.8); g.bezierCurveTo(r * 0.86, r * 0.2, r * 0.6, r * 0.7, 0, r); g.bezierCurveTo(-r * 0.6, r * 0.7, -r * 0.86, r * 0.2, -r * 0.8, -r * 0.8); g.closePath(); },
  arch: (g, r) => { g.beginPath(); g.moveTo(-r * 0.7, r * 0.96); g.lineTo(-r * 0.7, -r * 0.15); g.quadraticCurveTo(-r * 0.66, -r * 0.72, 0, -r); g.quadraticCurveTo(r * 0.66, -r * 0.72, r * 0.7, -r * 0.15); g.lineTo(r * 0.7, r * 0.96); g.closePath(); },
  coffin: (g, r) => poly(g, [[-r * 0.34, -r], [r * 0.34, -r], [r * 0.7, -r * 0.42], [r * 0.38, r], [-r * 0.38, r], [-r * 0.7, -r * 0.42]]),
  diamond: (g, r) => { g.beginPath(); g.moveTo(0, -r * 0.5); g.save(); g.rotate(Math.PI / 4); g.beginPath(); g.roundRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4, r * 0.12); g.restore(); },
  cloud: (g, r) => { g.beginPath(); for (const [x, y, k] of [[-0.55, 0.12, 0.42], [-0.3, -0.36, 0.46], [0.24, -0.44, 0.5], [0.58, 0.06, 0.41], [0.3, 0.44, 0.44], [-0.24, 0.46, 0.44], [0, 0, 0.62]]) { g.moveTo((x + k) * r, y * r); g.arc(x * r, y * r, k * r, 0, 7); } },
  speech: (g, r) => { g.beginPath(); g.ellipse(0, -r * 0.1, r * 0.98, r * 0.8, 0, 0, 7); g.moveTo(-r * 0.62, r * 0.3); g.lineTo(-r * 0.02, r * 0.6); g.lineTo(-r * 0.66, r * 0.98); g.closePath(); },
  keyhole: (g, r) => { g.beginPath(); g.arc(0, -r * 0.34, r * 0.62, 0, 7); g.moveTo(-r * 0.3, 0); g.lineTo(r * 0.3, 0); g.lineTo(r * 0.62, r * 0.98); g.lineTo(-r * 0.62, r * 0.98); g.closePath(); },
  plus: (g, r) => { const a = r * 0.96, b = r * 0.4; g.beginPath(); g.roundRect(-a, -b, 2 * a, 2 * b, r * 0.12); g.roundRect(-b, -a, 2 * b, 2 * a, r * 0.12); },
  ribbon: (g, r) => poly(g, [[-r * 0.62, -r], [r * 0.62, -r], [r * 0.62, r], [0, r * 0.66], [-r * 0.62, r]]),
};
