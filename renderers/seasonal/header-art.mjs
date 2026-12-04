import { ledgePoint } from './surfaces.mjs';
import { paletteColors } from './palette.mjs';
import { createContactLayer } from './contact-layer.mjs';
import { isNaturalWind, windSpeed } from './wind.mjs';
import { brushTrim } from './header-brush.mjs';

const paths = new Map();
function path(outline) {
  if (!paths.has(outline)) paths.set(outline, new Path2D(outline));
  return paths.get(outline);
}
function fill(ctx, color, outline) {
  ctx.fillStyle = color;
  ctx.fill(path(outline));
}
function line(ctx, color, width, outline) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke(path(outline));
}
function oval(ctx, x, y, rx, ry, color, angle = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}
// Side light and a darker return give a glazed or folded solid some volume.
// Paint each ornament and its light into a sprite once per layout.
function relief(ctx, outline, x1, y1, x2, y2, shine, shade) {
  const light = ctx.createLinearGradient(x1,y1,x2,y2);
  light.addColorStop(0,shine);
  light.addColorStop(.47,'#fff0');
  light.addColorStop(1,shade);
  fill(ctx,light,outline);
}
// A luminous bulb, lantern or flame is always backed by the same soft halo.
// Baking that falloff once per colour avoids constructing gradients for every socket on resize.
const haloStamps = new Map();
function halo(ctx, x, y, radius, color) {
  if (!haloStamps.has(color)) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 40;
    const ink = tile.getContext('2d');
    const glow = ink.createRadialGradient(20,20,0,20,20,20);
    glow.addColorStop(0,color);
    glow.addColorStop(1,'transparent');
    ink.fillStyle = glow;
    ink.fillRect(0,0,40,40);
    haloStamps.set(color,tile);
  }
  ctx.save();
  ctx.globalAlpha *= .45;
  ctx.drawImage(haloStamps.get(color), x-radius, y-radius, radius*2, radius*2);
  ctx.restore();
}
function festive(ctx, color, i, light) {
  ctx.rotate(Math.sin(i * 2.4) * .29);
  const bulb='M-1.7 2.5 Q-4 7 0 10 Q3.6 7 1.7 2.5Z';
  if (!light) {
    fill(ctx, '#3c5246', 'M-1.8 0 H1.8 V3 H-1.8Z');
    line(ctx, '#a6b2a38a', .50, 'M-1.2 .65H1.2M-1.4 2H1.3');
    fill(ctx, '#55554b', bulb);
    return;
  }
  halo(ctx, 0, 5.4, 10, color);
  fill(ctx, color, bulb);
  relief(ctx,bulb,-1.9,3,2.5,8,'#fff8d588','#47605a70');
  oval(ctx, -.7, 4.8, .55, 1.25, '#fff4d9', .1);
  line(ctx, '#ffecbb85', .45, 'M-.75 8 Q.2 8.9 .95 7.2');
}
function fairy(ctx, color, i, light) {
  const drop = 1.5 + (i % 3) * 1.1;
  if (!light) {
    ctx.fillStyle = '#b6a484';
    ctx.fillRect(-.36, 0, .72, drop);
    oval(ctx, 0, drop + 1, .94, 1.1, '#827861');
    return;
  }
  halo(ctx, 0, drop + 1, i % 4 ? 4.7 : 7.7, color);
  oval(ctx, 0, drop + 1, .94, 1.1, color);
  oval(ctx, -.2, drop + .7, .45, .54, '#fffbed');
}
function pennant(ctx, color, i) {
  ctx.rotate(Math.sin(i * 2.2) * .13);
  ctx.scale(1, 1 + i % 3 * .08);
  const flag='M-5 0Q-.8 1.1 5.5 0Q3.7 4.3 .6 8.9Q-2.8 5 -5 0Z';
  fill(ctx, color, flag);
  relief(ctx,flag,-4,1,4.5,4,'#fff4d987','#41254461');
  fill(ctx, '#41254428', 'M-.4 .8 L5.2 .1 Q3.7 4.3 .6 8.9Z');
  line(ctx, '#fffa', .42, 'M-4 .6 L4.6 .6');
}
function icicle(ctx, color, i) {
  const long=i%5===1||i%5===4;
  ctx.scale(.72 + ((i * 7) % 4) * .12, long?1.04:.48+((i*5)%7)*.074);
  const ice='M-4.3 -.8Q-3.5 1.5 -3.1 3.8L-1.7 7.2Q-.85 11.3 -.35 16.6Q.2 18.3 .62 15.6L1.3 8.8L2 5.1L2.5 4L3.4 -.1Z';
  fill(ctx,color,ice);
  relief(ctx,ice,-2.7,0,2.4,2,'#effeffcd','#42678197');
  fill(ctx,'#ecffffa3','M-3.4 .1L-1.7 .9L-.4 8.1L.13 15.6L-1.3 8Z');
  line(ctx, '#6f99adc9', .5, 'M1.7 1L.94 5.2M-1.8 3.7Q-.5 4.5 1 4M-.95 7.3Q-.1 7.6 .96 7.2');
  fill(ctx,'#e8f8f9b0','M-5 -.75Q-3 -2.3 -.3 -1.4Q2.9 -2 4.9 -.35L2.5 .9Q-.5 .05 -2 1.2L-4.7 .4Z');
  if(i%3===0)fill(ctx,'#b2d3decd','M3.1 -.2L5.2 -.4Q4.2 2.6 4.2 5.3Q3.65 6 3.5 4.2Z');
}
function fir(ctx, i) {
  const s=Math.sin(i*2.13)<-.44?-1:1;
  ctx.save();ctx.scale(s,1);ctx.rotate(.12*Math.cos(i*2.86));
  line(ctx, '#454f35', 1.6, 'M-10.5 1.4Q1 -.7 9.4 .85');
  line(ctx, '#a29f6f', .61, 'M-9.6 1.1Q-.4 -.7 8.8 .6');
  for(let k=0;k<8;k++){
    const x=-8+k*2.12;
    for(const side of [-1,1]){
      const bend=Math.sin(i*1.13+side*k*2.16)*.9;
      const needle=(4+.9*Math.cos(k*.67)+bend)*(1-.40*k/8);
      const y=side*(3.6+1.4*Math.sin(k*.77+1.3)+bend);
      ctx.beginPath();ctx.moveTo(x,.6);ctx.quadraticCurveTo(x+needle*.21,.5+y*.59,x+needle,y);
      ctx.quadraticCurveTo(x+needle*.48,1.1+y*.42,x,.95);
      ctx.fillStyle=side<0?(k%3?'#789b80':'#9eaf91'):(k%2?'#43745d':'#5e896d');ctx.fill();
    }
  }
  ctx.restore();
}
function evergreen(ctx, color, i, lights, light) {
  ctx.rotate(.11*Math.sin(i*2.18));
  if (light) {
    halo(ctx, 0, 3, 7, color);
    oval(ctx, 0, 3, 1.25, 1.45, color);
    oval(ctx, -.18, 2.8, .64, .72, '#fff0ae');
    return;
  }
  fir(ctx,i);
  if (!lights && i % 2 === 0) {
    line(ctx, '#cfbd91', .64, 'M.5 1 V4.3');
    oval(ctx, .5, 6.6, 2.7, 2.85, color);
    ctx.fillStyle = '#c5b297';ctx.fillRect(-.34,3.35,1.65,.9);
    oval(ctx, -.35, 5.8, .6, .8, '#fff1c6');
  }
}
function flame(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  halo(ctx, 0, -2, 6, color);
  fill(ctx, '#ffc065', 'M0 0 Q-3 -2.1 .65 -6.5 Q.15 -4.7 1.05 -3.8 Q3 -1.1 0 0Z');
  fill(ctx, '#fff3bf', 'M0 -.3 Q-1.25 -1.35 .35 -3.5 Q1.4 -1.5 0 -.3Z');
  ctx.restore();
}
function candles(ctx, color, i, light) {
  if (light) return flame(ctx, 0, 0, '#ffbc63');
  const h = 5.5 + i % 3 * 1.25;
  const wax=ctx.createLinearGradient(-2.15,0,2.1,0);
  wax.addColorStop(0,'#98683f');wax.addColorStop(.23,color);wax.addColorStop(.53,'#fbeac3');wax.addColorStop(1,color);
  ctx.fillStyle = wax;
  ctx.fillRect(-2, -h, 4, h);
  ctx.fillStyle = '#fff9';
  ctx.fillRect(-1.55, -h, .8, h - .3);
  line(ctx, '#ffedba9c', .73, 'M.6 -4.1 Q1.8 -2.5 1.2 -1.8');
  oval(ctx, 0, -h, 2, .65, '#ffe9bd');
  ctx.fillStyle = '#5f4436';
  ctx.fillRect(-.3, -h - 1, .6, 1.2);
}
function petalFlower(ctx, color, petals, long = false) {
  ctx.save();
  for (let k = 0; k < petals; k++) {
    ctx.rotate(Math.PI * 2 / petals);
    oval(ctx, 0, -2.45, long ? 1.25 : 1.75, long ? 2.85 : 2.3, color);
  }
  oval(ctx, 0, 0, 1.45, 1.3, long ? '#dfb04d' : '#f9deb1');
  oval(ctx, -.35, -.3, .44, .4, '#fcf1ae');
  ctx.restore();
}
function blossoms(ctx, color, i) {
  const s = i % 2 ? -1 : 1;
  ctx.scale(s, 1);
  line(ctx, '#aa8677', .86, 'M-7 0 Q-1 1 4 3 M-3 1 L-2 -2.5');
  oval(ctx, -5, -.7, 1.05, 2.3, '#729384', -.64);
  ctx.translate(2.9, 3.1);
  petalFlower(ctx, color, 5);
  ctx.translate(-5.3, -5.4);
  oval(ctx, 0, 0, 1.45, 1.93, color, .1);
}
function daisies(ctx, color, i) {
  ctx.rotate(i % 2 ? .13 : -.18);
  line(ctx,'#698b6d',.75,'M-6 1 Q-1 -1 5 1.8');
  oval(ctx, 6.4, 1.2, 2.6, .93, '#689876', -.4);
  petalFlower(ctx, color, 8, true);
}
function harvest(ctx, color, i) {
  ctx.rotate((i % 3 - 1) * .28);
  fill(
    ctx,
    color,
    'M0 -.7 Q-4 0 -6 4 L-2.7 3.5 L-3.1 6 Q.5 5.8 4.2 8 Q4 4.8 6 3.9 L4.2 2.9 L6.7 2 Q3.7 -.7 0 -.7Z',
  );
  line(ctx, '#793e2ac4', .65, 'M-1 -.5 Q.5 2.7 4 7 M1.3 3.5 L-2.3 4.7 M2.5 4.8 L4.3 4.3');
  if (i % 3 === 2) {
    oval(ctx, -7, 1.3, 1.35, 1.45, '#c76a40');
    oval(ctx, -5.5, 2.4, 1.13, 1.1, '#e4984f');
  }
}
function lantern(ctx, color, i, light) {
  ctx.scale(i % 2 ? .88 : 1, i % 2 ? .91 : 1);
  if (light) {
    halo(ctx, 0, 7, 10, color);
    halo(ctx, 0, 7, 4.7, '#ffe8a4');
    return;
  }
  line(ctx, '#b99b64', .72, 'M0 0 V3');
  const paper='M-3 2.8 Q-6 4.1 -5.3 8.8 Q-5 11 -3.2 11.8 L3.2 11.8 Q5.7 10.4 5.6 7 Q5.7 4.4 3 2.8Z';
  fill(ctx, color, paper);
  const glow=ctx.createRadialGradient(-.9,6.8,.22,-.7,7.1,5.7);
  glow.addColorStop(0,'#ffdf997f');glow.addColorStop(.48,'#ffbb6c51');glow.addColorStop(1,'#78312b8c');fill(ctx,glow,paper);
  line(ctx, '#57241f83', .64, 'M-2 3 Q-4.4 7 -2 11.5 M2 3 Q4.5 7 2 11.5');
  line(ctx, '#ffe1a250', .47, 'M-.6 3.1Q-1.3 7 -.55 11.2M-4.8 6Q.1 7 5.0 5.9');
  line(ctx, '#efc982', 1.2, 'M-3.2 2.9 H3.2 M-3.1 11.8 H3.1');
  line(ctx, '#dec286', .75, 'M0 12 V15.2 M-.75 14 V15.8 M.75 14 V15.8');
}
const perforatedFlag =
  'M-8 0 H8 V8.4 Q6.5 11.4 4.9 9 Q3.2 12.1 1.6 9.2 Q0 12.3 -1.6 9.2 Q-3.2 12 -4.9 9 Q-6.4 11.2 -8 8.4 Z M0 2 L2.1 4.3 L0 6.6 L-2.1 4.3Z M-6 3 L-4.5 4.6 L-6 6.2 L-7.1 4.6Z M6 3 L7.1 4.6 L6 6.2 L4.5 4.6Z M-3 6.5 L-2.1 7.7 L-3.1 8.75 L-4 7.5Z M3 6.5 L4 7.5 L3.1 8.75 L2.1 7.7Z';
function papel(ctx, color, i) {
  ctx.rotate(Math.sin(i * 1.9) * .09);
  ctx.fillStyle = color;
  ctx.fill(path(perforatedFlag), 'evenodd');
  ctx.save();ctx.clip(path(perforatedFlag),'evenodd');
  fill(ctx,'#4e27462b','M1 0 L6.8 0 L5 11 L-.3 10Z');ctx.restore();
  line(ctx, '#fffa', .52, 'M-7.3 1 H7.3');
}
const star =
  'M0 -4.4 L1.15 -1.4 L4.3 -1.3 L1.8 .75 L2.55 3.9 L0 2.05 L-2.6 3.9 L-1.75 .75 L-4.25 -1.3 L-1.15 -1.4Z';
function crescent(ctx, color, i) {
  const d = i % 2 ? 4 : 2;
  ctx.fillStyle = '#c5ad7b';
  ctx.fillRect(-.36, 0, .72, d + .4);
  oval(ctx,0,d,.85,.65,'#f3d9a7');
  ctx.translate(0, 5 + d);
  if (i % 2) {
    ctx.scale(.75, .75);
    fill(ctx, color, star);
    fill(ctx,'#fff3c295','M0 -4.4L.1 .1L-4.25 -1.3L-1.15 -1.4ZM.1 .1L2.55 3.9L1.8 .75L4.3 -1.3Z');
  } else {
    const moon='M1.9 -5.3 C-7 -6 -8 5 0 6.1 Q4.4 6.7 6.7 2.6 C-1 7 -4.9 -1.1 1.9 -5.3Z';
    fill(ctx,color,moon);relief(ctx,moon,-4.1,-2.6,2.3,5.6,'#fff7c79e','#9a6b487a');
    line(ctx,'#ffefd3a6',.43,'M-1.1 -4.75Q-4.75 -3.25 -4.8 .52');
  }
}
function diya(ctx, color, i, light) {
  if (light) return flame(ctx, 0, 0, '#ffbc62');
  fill(ctx, color, 'M-6.6 -1.6 Q0 1.2 7 -2.1 Q5.6 3.1 1.8 3.3 L-.8 3.5 Q-4.6 3 -6.6 -1.6Z');
  line(ctx, '#f7c778', .9, 'M-6 -.9 Q0 1.2 6.5 -1.8');
  oval(ctx, 2.3, .9, .65, .65, '#f6dd97');
}
function ribbons(ctx, color, i) {
  ctx.rotate(i % 2 ? .17 : -.15);
  if (i % 3 === 1) ctx.scale(-1,.88);
  fill(
    ctx,
    color,
    'M-2.7 0 L2 0 Q3 2.7 -.8 5 L-3 6 Q-5 7.6 1 8.8 Q4 9.8 2 12.8 L.2 14.2 L.6 12 Q2 11 -2.9 10 Q-7.4 7.4 -3.2 4.7 L-.7 3.1 Q1 1.8 -2.7 1Z',
  );
  line(ctx, '#fff8', .66, 'M-.7 4.5 Q-6 6.6 -3.7 7.8 M.3 9 Q3.5 10.3 1.7 12.5');
  fill(ctx,'#4927426e','M-3.5 5.1Q-5.8 7.9 -.5 8.8L1 9.5Q-6.3 8.2 -4.8 6.1Z M.1 12.2Q2.3 10.4 -1.7 9.9L-2.8 9.3Q3.8 10.2 .1 12.2Z');
}
function bats(ctx, color, i) {
  const turn = i % 2 ? -.13 : .12;
  ctx.rotate(turn);
  ctx.scale(i % 3 === 0 ? .86 : 1, i % 3 === 0 ? .86 : 1);
  line(ctx, '#b4a19291', .48, 'M0 0 V2');
  ctx.translate(0, 6.4);
  const bat =
    'M-1.4 -2 L-2.1 -3.7 L.05 -2.9 L1.55 -3.7 L1.53 -1.5 Q5 -4.8 9 -3 Q6.8 -1.8 7.4 .6 Q4.9 -.3 4.1 2.3 Q2.4 1.3 1.1 3.9 L0 4.8 L-1 3.8 Q-2.4 1.2 -4 2.3 Q-4.8 -.2 -7.4 .7 Q-7 -1.7 -9 -3.1 Q-5.6 -4.7 -1.4 -2Z';
  fill(ctx, color, bat);
  line(ctx, '#b6a6d9a6', .65, bat);
  line(ctx, '#ac94bd8a', .47, 'M-6 -2.6 Q-3.1 -2.2 -1.4 .7 M5.8 -2.4 Q3.4 -2.1 1.4 .7');
}
const pumpkinFace = 'M-3.4 7 L-2.1 5.2 L-1.1 7Z M1.1 7 L2.3 5.2 L3.6 7Z M-2.4 8.7 Q0 9.7 2.5 8.7 Q.1 12.2 -2.4 8.7Z';
function pumpkins(ctx, color, i, light) {
  ctx.scale(.94 + .13*(i%2), .94 + .09*(i%3));
  if (light) {
    halo(ctx, 0, 8, 5, '#ffb04c');
    fill(ctx, '#ffe7a0', pumpkinFace);
    return;
  }
  line(ctx, '#958265', .6, 'M0 0 V2');
  fill(ctx, '#759067', 'M-.7 4 Q-2 .4 .6 1 L1.1 3.5Z');
  oval(ctx, -2.4, 7.3, 3.6, 4.7, color, .13);
  oval(ctx, 2.3, 7.3, 3.7, 4.7, color, -.12);
  oval(ctx, 0, 7.4, 3, 4.8, color);
  line(ctx, '#87462889', .55, 'M-2.5 3 Q-4 7 -2.2 11 M2.5 3 Q4 7 2.2 11');
  fill(ctx, '#855735', pumpkinFace);
}
function signalFlag(ctx, color, i) {
  ctx.rotate((i % 3 - 1) * .09);
  const flag = 'M-6.3 0 Q0 .9 6.4 0 L6.3 9.2 Q0 10 -6.3 9Z';
  fill(ctx, color, flag);
  ctx.save();
  ctx.clip(path(flag));
  switch (i % 4) {
    case 0:
      fill(ctx, '#f9e9c1', 'M-7 0 L-4 0 L7 7 V10 L4.3 10 L-7 2.6Z');
      break;
    case 1:
      fill(ctx, '#263c61', 'M-6.5 0 H0 V4.7 H6.5 V10 H0 V4.7 H-6.5Z');
      break;
    case 2:
      line(ctx, '#f2ddaa', 2.5, 'M-7 5 H7 M0 -1 V10');
      break;
    default:
      oval(ctx, 0, 4.8, 2.6, 2.6, '#e5a44f');
      break;
  }
  ctx.restore();
  line(ctx, '#fffa', .54, 'M-5.7 .65 Q0 1.3 5.8 .65');
}
function marquee(ctx, color, i, light) {
  if (!light) {
    oval(ctx, 0, 0, 3.5, 3.45, '#573b29');
    oval(ctx, 0, -.3, 2.65, 2.6, '#827459');
    line(ctx,'#ffeac472',.49,'M-2.3 1.6 Q0 3.5 2.3 1.3');
    return;
  }
  halo(ctx, 0, 0, 8, color);
  oval(ctx, 0, -.3, 2.65, 2.6, color);
  oval(ctx, -.62, -1, 1.05, .88, '#fff6cf');
}
function heart(ctx, color, i) {
  ctx.translate(-5, 2 + (i % 2) * 1.5);
  fill(
    ctx,
    color,
    'M0 1.5 H1.5 V0 H4.5 V1.5 H6 V0 H9 V1.5 H10.5 V4.5 H9 V6 H7.5 V7.5 H6 V9 H4.5 V7.5 H3 V6 H1.5 V4.5 H0Z',
  );
  ctx.fillStyle = '#fff9';ctx.fillRect(1.5,1.5,1.5,1.5);
  ctx.fillStyle = '#a534626b';ctx.fillRect(6,6,1.5,1.5);
}

const warm = ['#ffe39b', '#ffbf80', '#ffe9af'];
const leaf = ['#ad5433', '#de9657', '#bc7148', '#c6a35b'];
const bloom = ['#f8becd', '#ffe5dc', '#e3a2be'];
const rainbow = ['#ec6c74', '#f4ab67', '#f4d77f', '#85ca94', '#87bce7', '#af8cd3'];
// Motif spacing is in CSS pixels. Shelf ornaments stand on the top rim; hem ornaments hang under the controls.
const styles = {
  festive: { draw: festive, spacing: 22, colors: ['#ff7061', '#ffd888', '#83d9ae', '#a6c7ff', '#ffe3a4'] },
  fairy: { draw: fairy, spacing: 13, colors: warm },
  pennants: { draw: pennant, spacing: 22, colors: rainbow },
  icicles: { draw: icicle, spacing: 10, colors: ['#b4ddeb', '#92bdcf', '#c5e9ef'], sag: 0, wire: '#bfdde8' },
  evergreen: {
    draw: (c, v, i) => evergreen(c, v, i, false),
    spacing: 13,
    colors: ['#dc6b58', '#d8ad5e'],
    sag: 3,
    wire: '#40644e',
  },
  evergreenlights: {
    draw: (c, v, i, light) => evergreen(c, v, i, true, light),
    spacing: 12,
    colors: warm,
    sag: 3,
    wire: '#40644e',
  },
  candles: { draw: candles, spacing: 30, colors: ['#f3d79e', '#d8b779', '#eee4d0'], shelf: true },
  blossoms: { draw: blossoms, spacing: 16, colors: bloom, sag: 4, wire: '#a18976' },
  daisies: { draw: daisies, spacing: 14, colors: ['#fff2d2', '#ffebce', '#f9f6e6'], sag: 4, wire: '#768d69' },
  harvest: { draw: harvest, spacing: 14, colors: leaf, sag: 3, wire: '#937452' },
  lanterns: { draw: lantern, spacing: 27, colors: ['#e56755', '#e8845b', '#da594d'], sag: 3 },
  papel: { draw: papel, spacing: 21, colors: ['#e48daa', '#f2ab5e', '#ac99dc', '#62c4a7'], sag: 3 },
  crescent: { draw: crescent, spacing: 23, colors: ['#ead89d', '#fff0b5'], sag: 3 },
  diyas: { draw: diya, spacing: 26, colors: ['#c9764b', '#d18351', '#b45d46'], shelf: true },
  ribbons: { draw: ribbons, spacing: 17, colors: rainbow, sag: 4 },
  bats: { draw: bats, spacing: 26, colors: ['#302b42', '#4b425a', '#342e42'], sag: 3, wire: '#726a7c' },
  pumpkins: { draw: pumpkins, spacing: 21, colors: ['#dea052', '#ee945a', '#cb8045'], sag: 3 },
  flags: {
    draw: signalFlag,
    spacing: 19,
    colors: ['#b35350', '#efdcb0', '#38798e', '#c25548'],
    sag: 4,
    wire: '#ab9476',
  },
  marquee: { draw: marquee, spacing: 12, colors: warm, sag: 0, wire: '#b78c5a' },
  pixelhearts: { draw: heart, spacing: 19, colors: ['#ff8eac', '#df618d', '#ffb4c3'], sag: 1, wire: '#a987b5' },
};
export const headerStyles = new Set(['none', ...Object.keys(styles)]);
function layoutHeader(ledge, style, hangingScale) {
  const design = styles[style], width = ledge.box.width;
  const margin = Math.min(.12, 14 / width), usable = 1 - margin * 2;
  const run = width * usable;
  const spans = Math.max(1, Math.round(run / 86));
  const rigid = style === 'marquee' || style === 'pixelhearts' || design.shelf;
  const growing = ['evergreen','evergreenlights','blossoms','daisies','harvest','icicles'].includes(style);
  const wobble = i => Math.sin(i * 2.38 + Math.sin(i * .87));
  const sag = (design.sag ?? 6) * hangingScale * Math.min(1, run / spans / 60);
  function anchor(t) {
    const point = ledgePoint(ledge, margin + t * usable, !design.shelf);
    const segment = Math.floor(t * spans), u = t * spans - segment;
    const dip = rigid ? 1 : .90 + .16 * Math.sin(segment * 1.64);
    point.y += design.shelf ? .1 : -1.3 + sag * dip * 4 * u * (1 - u);
    return point;
  }
  const wire = new Path2D();
  if (!design.shelf) {
    for (let i = 0; i <= spans * 12; i++) {
      const p = anchor(i / (spans * 12));
      if (i) wire.lineTo(p.x, p.y);
      else wire.moveTo(p.x, p.y);
    }
  }
  const count = Math.max(1, Math.round(run / design.spacing));
  const motifScale = Math.min(1, run / count / design.spacing);
  const sockets = Array.from({length:count}, (_, i) => {
    const shift = rigid ? 0 : wobble(i + 2) * (growing ? .19 : .085);
    const p = anchor((i + .5 + shift) / count);
    return {
      x:p.x, y:p.y, phase:i * 2.39996,
      scale:hangingScale * motifScale * (rigid ? 1 : 1 + wobble(i + .73) * (growing ? .16 : .075)),
      angle:rigid ? 0 : wobble(i + 1.8) * (growing ? .13 : .057),
    };
  });
  return {wire,sockets};
}

// Short ornaments move less than fabric. Marquee sockets and candle bases stay fixed.
const swing = {
  festive:.17, fairy:.14, pennants:.58, evergreen:.09, evergreenlights:.09,
  blossoms:.23, daisies:.21, harvest:.34, lanterns:.31, papel:.54,
  crescent:.28, ribbons:.59, bats:.38, pumpkins:.14, flags:.52, pixelhearts:.22, icicles:.07,
};
const lamps = {
  festive:'alternating', fairy:'twinkle', evergreenlights:'twinkle', marquee:'chase',
  lanterns:'ember', pumpkins:'ember', candles:'flame', diyas:'flame',
};
const stampSize = 44;

function bakeOrnaments(count, design, colors, style, dpr) {
  const mode = lamps[style];
  const layers = mode === 'alternating' ? 3 : mode ? 2 : 1;
  const tile = Math.ceil(stampSize * dpr);
  const atlas = document.createElement('canvas');
  const columns = Math.min(24, count * layers);
  atlas.width = columns * tile;
  atlas.height = Math.ceil(count * layers / columns) * tile;
  const ctx = atlas.getContext('2d');
  const stamps = [];
  for (let i = 0; i < count; i++) {
    const lit = mode && (style !== 'evergreenlights' || i % 2 === 0);
    stamps[i] = [];
    for (let layer = 0; layer < (lit ? layers : 1); layer++) {
      const slot = i * layers + layer;
      const x = slot % columns * tile, y = Math.floor(slot / columns) * tile;
      stamps[i].push([x,y]);
      ctx.save();
      ctx.setTransform(tile / stampSize,0,0,tile / stampSize,x + tile / 2,y + tile / 2);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const color = colors[(i + (layer === 2 ? 1 : 0)) % colors.length];
      design.draw(ctx, color, i, layer !== 0);
      ctx.restore();
    }
  }
  return {atlas,tile,stamps};
}

function lightLevel(mode, t, i, phase) {
  if (mode === 'chase') return .22 + .78 * (.5 + .5 * Math.cos(t * 2.5 - i * 1.2)) ** 2;
  if (mode === 'alternating') return .71 + .29 * Math.cos(t * 1.55 + (i % 2) * Math.PI);
  const slow = Math.sin(t * (1.43 + .21 * (i % 4)) + phase);
  const fast = Math.sin(t * 3.79 - phase * .8);
  if (mode === 'twinkle') return .27 + .73 * (.5 + .35 * slow + .15 * fast) ** 2;
  return .77 + .15 * slow + .08 * fast;
}

function paintStamp(ctx, {atlas,tile}, [x,y]) {
  ctx.drawImage(atlas,x,y,tile,tile,-stampSize/2,-stampSize/2,stampSize,stampSize);
}

function paintHeader(ctx, scene, art, style, dpr, time, breeze, animated) {
  const {wire,sockets} = scene;
  const design = styles[style], mode = lamps[style];
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,ctx.canvas.width / dpr,ctx.canvas.height / dpr);
  if (!design.shelf) {
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = style === 'marquee' ? 4 : 1.7;
    ctx.strokeStyle = style === 'marquee' ? '#6c4b35' : '#352f2d';
    ctx.stroke(wire);
    ctx.lineWidth = style === 'marquee' ? 1.4 : .75;
    ctx.strokeStyle = design.wire || '#aa916e';
    ctx.stroke(wire);
  }
  for (let i = 0; i < sockets.length; i++) {
    const {x,y,scale,angle,phase} = sockets[i];
    const stamps = art.stamps[i % art.stamps.length];
    const touch = sockets[i].offset || 0;
    const wave = Math.sin(time * 2.27 - x * .024 + .21 * Math.sin(phase));
    const deflection = animated ? breeze * (.78 + .22 * wave) : 0;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.rotate(angle - (swing[style] || 0) * (deflection + touch * 1.8));
    paintStamp(ctx,art,stamps[0]);
    if (stamps.length > 1) {
      const brightness = animated ? Math.min(1, lightLevel(mode,time,i,phase) + Math.abs(touch) * .9) : 1;
      ctx.globalAlpha = brightness;
      if (mode === 'flame') {
        const candle = style === 'candles';
        ctx.translate(candle ? 0 : 1.6, candle ? -6.5 - i % 3 * 1.25 : -1.6);
        ctx.rotate(deflection * .5 - touch * .9 + (animated ? .12 * Math.sin(time * 4.63 + phase) : 0));
        ctx.scale(1, animated ? .93 + .10 * Math.sin(time * 5.1 + phase) : 1);
      }
      paintStamp(ctx,art,stamps[1]);
      if (stamps.length === 3 && animated) {
        // The next diode in the selected palette fades in as the other circuit dims.
        const blend = .5 + .5 * Math.sin(time * .84 + Math.PI * (i % 2));
        ctx.globalAlpha = brightness * blend * blend * (3 - 2 * blend);
        paintStamp(ctx,art,stamps[2]);
      }
    }
    ctx.restore();
  }
}

// All visible rims share their ornament artwork, wind sample and 20 Hz clock.
// Every strip stays attached to its own native scrolling surface.
export function createSegmentTrims() {
  const mounts = new Map();
  let style, artKey, art, wind, dpr, timer, lastTick, elapsed = 0;
  let paused = true, ambient = false, poseInMotion = false;

  function stop() {
    clearTimeout(timer);
    timer = lastTick = undefined;
  }
  function schedule() {
    if (!timer && !paused && !document.hidden && mounts.size) {
      lastTick ??= performance.now();
      timer = setTimeout(tick,50);
    }
  }
  function windDeflection() {
    return isNaturalWind(wind) ? .14 + .09 * Math.sin(elapsed * .58) : Math.tanh(windSpeed(wind) / 185);
  }
  function tick() {
    timer = undefined;
    if (paused || document.hidden) { stop(); return; }
    const now = performance.now(), dt = Math.min(.08, (now - lastTick) / 1000);
    lastTick = now;
    elapsed += dt;
    const breeze = windDeflection();
    let moving = false;
    for (const trim of mounts.values()) {
      if (!ambient && !trim.brushed) continue;
      if (trim.brushed) {
        trim.brushed = false;
        for (const socket of trim.scene.sockets) {
          if (!socket.kick && !socket.offset) continue;
          // A damped pendulum returns each ornament to its current wind pose.
          socket.kick = ((socket.kick || 0) - (socket.offset || 0) * 9 * dt) * Math.exp(-5 * dt);
          socket.offset = (socket.offset || 0) + socket.kick * 9 * dt;
          if (Math.abs(socket.kick) + Math.abs(socket.offset) < .008) socket.kick = socket.offset = 0;
          else trim.brushed = moving = true;
        }
      }
      paintHeader(trim.ctx, trim.scene, art, style, dpr, elapsed, breeze, poseInMotion);
    }
    if (ambient || moving) schedule();
    else stop();
  }
  function destroy() {
    stop();
    for (const trim of mounts.values()) trim.contact.destroy();
    mounts.clear();
    art = artKey = undefined;
  }
  function update(surfaces, next, palette, ratio, settings) {
    const design = styles[next];
    if (!design || !settings.intensity || !surfaces.length) { destroy(); return; }
    const freeze = settings.paused || document.hidden;
    const shouldAnimate = !freeze && Boolean(lamps[next] || (swing[next] && settings.wind.strength !== 'still'));
    const sharedKey = [next,palette,ratio].join('/');
    const artChanged = sharedKey !== artKey;
    const redraw = artChanged || !freeze && (wind !== settings.wind || shouldAnimate !== ambient || paused);
    if (!freeze || next !== style) poseInMotion = shouldAnimate;
    if (artChanged) art = undefined;
    artKey = sharedKey; style = next; wind = settings.wind; dpr = ratio;
    paused = freeze; ambient = shouldAnimate;
    if (paused) stop();

    for (const [surface,trim] of mounts) {
      if (surface.visible && surfaces.includes(surface)) continue;
      trim.contact.destroy();
      mounts.delete(surface);
    }
    const colors = paletteColors(palette) || design.colors;
    const breeze = windDeflection();
    for (const surface of surfaces) {
      if (!surface.visible) continue;
      const {ledge,geometryKey,element} = surface;
      const {box} = ledge;
      let trim = mounts.get(surface);
      if (!trim) {
        const contact = createContactLayer(element,'header',ledge);
        contact.canvas.dataset.layer = 'header';
        trim = {contact};
        mounts.set(surface,trim);
      }
      const edge = design.shelf ? Math.max(ledge.left[1],ledge.right[1]) : Math.max(ledge.bottomLeft[1],ledge.bottomRight[1]);
      const top = (design.shelf ? 0 : box.height) - (20 + edge);
      const geometryChanged = geometryKey !== trim.key || artChanged;
      if (geometryChanged || trim.contact.sibling && (trim.left !== box.left || trim.top !== box.top)) {
        trim.ctx = trim.contact.fit(ledge,-16,top,Math.ceil(box.width+32),Math.ceil(46+edge),ratio);
        trim.left = box.left; trim.top = box.top;
      }
      if (geometryChanged) {
        let scale = 1;
        const header = element.closest('[data-seasonal-header]');
        if (header && !design.shelf && box.top > innerHeight / 2 && innerHeight - box.bottom < 24
            && getComputedStyle(header).position === 'fixed') {
          const reach = next === 'icicles' ? 21 : ['lanterns','ribbons','crescent'].includes(next) ? 17 : 13;
          scale = Math.max(.48, Math.min(1, (innerHeight - box.bottom) / (reach + (design.sag ?? 6))));
        }
        const local = {...ledge,box:{left:16,top:20+edge,bottom:20+edge,width:box.width}};
        trim.scene = layoutHeader(local,next,scale);
        trim.key = geometryKey;
        trim.brushed = false;
        trim.canvasTop = top;
        // Repeat a complete palette and even/odd lighting circuit on long runs.
        const count = Math.min(trim.scene.sockets.length,colors.length * 6);
        if (!art || art.stamps.length < count) art = bakeOrnaments(count,design,colors,next,ratio);
      }
      if (geometryChanged || redraw) paintHeader(trim.ctx,trim.scene,art,style,dpr,elapsed,breeze,poseInMotion);
    }
    if (mounts.size && (ambient || [...mounts.values()].some(trim => trim.brushed))) schedule();
    else stop();
  }
  function brush(stroke) {
    if (paused || document.hidden) return;
    for (const [surface,trim] of mounts) {
      if (stroke.modal && !stroke.modal.contains(surface.element)) continue;
      const {box} = surface.ledge;
      const top = box.top + trim.canvasTop;
      if (stroke.right < box.left || stroke.left > box.right || stroke.bottom < top || stroke.top > box.bottom + 24) continue;
      if (brushTrim(trim.scene.sockets,stroke,box.left - 16,top)) {
        trim.brushed = true;
        schedule();
      }
    }
  }
  return {update, brush, destroy};
}
