export { createSegmentTrims, headerStyles } from './header-art.mjs';

const leafPaths = [
  'M-11 1 L-6 -2 L-8 -7 L-3 -5 L-2 -11 L1 -7 L4 -11 L5 -5 L10 -7 L8 -2 L13 -1 L8 2 L9 5 L4 5 L2 9 L0 6 L-5 7 L-4 4Z',
  'M-11 1 Q-6 -4 -5 -4 Q-9 -8 -4 -7 Q-2 -7 -2 -5 Q-3 -10 1 -9 Q4 -8 3 -5 Q7 -11 8 -7 L8 -4 Q14 -6 13 -2 Q12 0 8 1 Q11 5 7 5 L4 4 Q5 9 1 7 L-2 4 Q-3 8 -6 5Z',
  'M-11 1 Q-5 -9 3 -7 Q9 -6 13 -3 Q9 1 5 4 Q-4 9 -11 1Z',
];
const paperPaths = [
  'M-11 -4 L9 -5 L11 4 L-9 5Z',
  'M-12 -2 Q-6 -6 0 -4 L9 -7 L11 -1 L2 3 Q-6 1 -9 5Z',
  'M-8 -5 L6 -6 L8 4 L-6 6Z',
];
const petalPaths = [
  'M-12 2 Q-9 -5 -2 -7 Q4 -10 8 -7 Q9 -5 6 -3 Q12 -5 13 -2 Q13 4 6 6 Q-2 8 -12 2Z',
  'M-12 2 Q-6 -7 2 -8 Q8 -9 10 -6 L8 -3 Q14 -5 13 -1 Q10 5 5 6 Q-4 7 -12 2Z',
  'M-12 3 Q-8 -6 -2 -7 Q2 -8 7 -6 L5 -3 Q12 -4 12 0 Q9 6 4 7 Q-2 8 -12 3Z',
];
const piecePaths = { leaves: leafPaths, confetti: paperPaths, petals: petalPaths };
const pieceCache = new Map();
const snowCache = [];
function sprite(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

// The fruit trails behind a fine stalk and a splayed, cup-shaped pappus.
function drawSeed(ctx, type, color) {
  ctx.lineCap = 'round';
  const spread = .88 + type * .12;
  for (let i = 0; i < 15; i++) {
    const angle = (i / 14 - .5) * 2.85 * spread;
    const length = 7.1 + 2.2 * Math.cos(i * 1.8 + type);
    const x = 3.2 + Math.cos(angle) * length, y = Math.sin(angle) * length;
    ctx.strokeStyle = i % 3 ? color : '#fff7dbce';
    ctx.lineWidth = i % 3 ? .74 : .52;
    ctx.beginPath();
    ctx.moveTo(3.2, .4); ctx.quadraticCurveTo(4.5, y * .52, x, y); ctx.stroke();
    ctx.lineWidth = .44;
    ctx.beginPath();
    ctx.moveTo(x - .9, y * .9); ctx.lineTo(x + .5, y + (i < 7 ? -.65 : .65)); ctx.stroke();
  }
  ctx.lineWidth = .92;
  ctx.strokeStyle = '#f3e2bb';
  ctx.beginPath(); ctx.moveTo(-8, .7); ctx.quadraticCurveTo(-2, 1, 3.4, .35); ctx.stroke();
  ctx.fillStyle = '#bd935d';
  ctx.beginPath(); ctx.ellipse(-9.7, .8, 3.1, .85, -.07, 0, Math.PI * 2); ctx.fill();
}

export function pieceSprite(kind, type, color) {
  const key = kind + '/' + type + '/' + color;
  if (pieceCache.has(key)) return pieceCache.get(key);
  const [canvas, ctx] = sprite(64);
  ctx.setTransform(2, 0, 0, 2, 32, 32);
  if (kind === 'seeds') {
    drawSeed(ctx, type, color);
    pieceCache.set(key, canvas);
    return canvas;
  }
  const leaf = kind === 'leaves';
  const petal = kind === 'petals';
  const shape = new Path2D(piecePaths[kind][type]);
  ctx.fillStyle = color;
  ctx.fill(shape);
  ctx.save();
  ctx.clip(shape);
  const sheen = ctx.createLinearGradient(-7, -9, 6, 8);
  sheen.addColorStop(0, petal ? '#fff7f0bb' : '#ffefbc99');
  sheen.addColorStop(.40, '#fff9ee14');
  sheen.addColorStop(.53, '#4e242e03');
  sheen.addColorStop(petal ? .72 : .55, petal ? '#ae698226' : leaf ? '#58230e32' : '#45315138');
  sheen.addColorStop(1, petal ? '#8733545e' : leaf ? '#49200c96' : '#241f3955');
  ctx.fillStyle = sheen;
  ctx.fillRect(-15, -14, 30, 28);
  if (leaf) {
    const edge = ctx.createRadialGradient(-2,-.5,.8,-2,-.5,14);
    edge.addColorStop(0,'#cf8e3f00');edge.addColorStop(.67,'#96552a03');edge.addColorStop(1,'#62352078');
    ctx.fillStyle=edge;ctx.fill(shape);
    ctx.lineWidth = .63;
    ctx.strokeStyle = '#5e3219a6';
    ctx.stroke(new Path2D('M-11 1 Q-2 -1 11 -3 M-6 0 L-6 -4 M-4 0 L0 5 M-2 -1 L-1 -6 M1 -1 L6 3 M3 -2 L6 -6'));
    ctx.lineWidth = .45;
    ctx.strokeStyle = '#fff0b28c';
    ctx.stroke(new Path2D('M-11 .5 Q-2 -1.6 10 -3'));
    ctx.strokeStyle='#653b224d';ctx.lineWidth=.39;
    ctx.stroke(new Path2D('M-5.2 -.5Q-6.4 -1.7 -6.9 -3.2 M-3.4 2.4Q-2.8 2.6 -1.1 3.3 M2.5 .3Q4.4 .2 5.7 .7 M1.8 -1.6Q3.5 -3 4.2 -4.5'));
  } else if (petal) {
    ctx.strokeStyle = '#fff3f078';
    ctx.lineWidth = .65;
    ctx.stroke(new Path2D('M-10 2 Q-2 1 7 -3 M-6 2 Q0 4 7 3'));
    const throat=ctx.createRadialGradient(-9,2,.24,-8,2,10);
    throat.addColorStop(0,'#c086835e');throat.addColorStop(.53,'#f1b7bd17');throat.addColorStop(1,'#efb9c000');
    ctx.fillStyle=throat;ctx.fill(shape);ctx.lineWidth=.5;ctx.strokeStyle='#a96b802c';
    ctx.stroke(new Path2D('M-9 2Q-2 -2 3 -5M-9 2Q.2 .0 6 -1.7M-9 2Q-1 5.6 5.5 4.5'));
  } else {
    ctx.fillStyle = '#ffffff29';
    ctx.fill(new Path2D('M-12 -6 L-4 -6 L2 6 L-10 6Z'));
    ctx.strokeStyle = '#fff4de99';
    ctx.lineWidth = .65;
    ctx.stroke(new Path2D('M-4 -6 L2 6'));
    ctx.lineWidth = .8;
    ctx.strokeStyle = '#fff5d89c';
    ctx.stroke(new Path2D('M-10 -3.8 Q-.4 -5 8.8 -3.7'));
  }
  if (petal) {
    const tip = ctx.createRadialGradient(6,-3,0,5,-2,8);
    tip.addColorStop(0,'#fff3ed69');tip.addColorStop(1,'#fff3ed00');ctx.fillStyle=tip;ctx.fill(shape);
  }
  ctx.restore();
  if (leaf) {
    ctx.strokeStyle = '#a16c39';
    ctx.lineWidth = .92;
    ctx.stroke(new Path2D('M-15 3 Q-12 1 -8 0'));
  }
  pieceCache.set(key, canvas);
  return canvas;
}

// Three focal planes leave most snowfall small, with occasional near-lens flakes.
export function snowSprite(type) {
  if (snowCache[type]) return snowCache[type];
  const [canvas, ctx] = sprite(40);
  ctx.translate(20, 20);
  if (type === 2) {
    ctx.strokeStyle = '#f1f8ff';
    ctx.lineWidth = 1.22;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, -11);
      ctx.moveTo(-2.7, -8.1); ctx.lineTo(0,-5.4); ctx.lineTo(2.7,-8.1);
      ctx.moveTo(-2.1,-10); ctx.lineTo(0,-8.4); ctx.lineTo(2.1,-10);
      ctx.moveTo(0,-2.5); ctx.lineTo(2.2,-3.9);
      ctx.stroke();
    }
  } else {
    const puff = ctx.createRadialGradient(-1.2, -.8, 0, 0, 0, type === 1 ? 15 : 11);
    puff.addColorStop(0, '#f5fbff');
    puff.addColorStop(type === 1 ? .30 : .63, type === 1 ? '#eaf7ffd3' : '#e2f0fff2');
    puff.addColorStop(.86, type === 1 ? '#cadeff25' : '#d7ebff71');
    puff.addColorStop(1, '#d4e8ff00');
    ctx.fillStyle = puff;
    ctx.fillRect(-18, -18, 36, 36);
  }
  return (snowCache[type] = canvas);
}

export function drawPiece(ctx, item, x, y, angle, aspect, opacity, settled = false) {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x, y);
  ctx.rotate(angle);
  const r = item.size * 1.38;
  if (settled) {
    ctx.fillStyle = 'rgba(14, 9, 10, .36)';
    ctx.beginPath();
    ctx.ellipse(0, r * .23, r * .60, Math.max(.6, r * aspect * .21), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.drawImage(item.sprite, -r, -r * aspect, 2 * r, 2 * r * aspect);
  ctx.restore();
}

// A small beetle silhouette interrupts the halo where its abdomen is unlit.
let amberGlow;
export function glowSprite() {
  if (amberGlow) return amberGlow;
  const [canvas, ctx] = sprite(64);
  const halo = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  halo.addColorStop(0, '#fffbe6');
  halo.addColorStop(.12, '#fff6c7');
  halo.addColorStop(.24, '#ffdb75cf');
  halo.addColorStop(.35, '#ffc45355');
  halo.addColorStop(.64, '#f6aa3420');
  halo.addColorStop(1, '#e7a84b00');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 64, 64);
  ctx.save();ctx.translate(32,31);ctx.rotate(-.47);
  ctx.fillStyle='#4e493aab';
  ctx.beginPath();ctx.ellipse(0,-3.4,1.65,3.55,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#b6ac7770';
  ctx.beginPath();ctx.ellipse(-2.35,-3.7,1.05,3.9,-.57,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.ellipse(2.6,-4.0,.94,3.5,.57,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff5b8';ctx.beginPath();ctx.ellipse(0,1.45,1.7,2.28,0,0,Math.PI*2);ctx.fill();ctx.restore();
  amberGlow = canvas;
  return canvas;
}

let cinder;
export function emberSprite() {
  if (cinder) return cinder;
  const [canvas, ctx] = sprite(48);
  const halo = ctx.createRadialGradient(24, 24, 0, 24, 24, 22);
  halo.addColorStop(0, '#ffcd79');
  halo.addColorStop(.18, '#ff873ed9');
  halo.addColorStop(.46, '#e6532145');
  halo.addColorStop(1, '#c23a1600');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 48, 48);
  const trail = ctx.createLinearGradient(24,23,26,40);
  trail.addColorStop(0,'#ffab5890');trail.addColorStop(1,'#eb571000');
  ctx.fillStyle = trail;
  ctx.beginPath();ctx.moveTo(23,22);ctx.quadraticCurveTo(24,30,27,41);ctx.lineTo(26,24);ctx.fill();
  ctx.fillStyle = '#ffdeb0';
  ctx.beginPath();
  ctx.moveTo(23, 18); ctx.lineTo(26, 22); ctx.lineTo(24, 28); ctx.lineTo(22, 25);
  ctx.closePath(); ctx.fill();
  cinder = canvas;
  return canvas;
}
