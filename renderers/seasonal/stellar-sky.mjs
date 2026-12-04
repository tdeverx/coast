// Detail in the night sky has two scales: diffuse interstellar dust and tiny,
// sharply focused points. Only the first benefits from a scaled texture.
const tau = Math.PI * 2;
const spectrum = ['198,219,255', '215,231,255', '235,240,247', '255,239,212', '255,215,175'];

function generator(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

const noise = new Float32Array(64 * 64);
const noiseSeed = generator(2457);
for (let i = 0; i < noise.length; i++) noise[i] = noiseSeed();

function cloud(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const tx = x - ix, ty = y - iy;
  const u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
  const top = (iy & 63) * 64, bottom = ((iy + 1) & 63) * 64;
  const left = ix & 63, right = (ix + 1) & 63;
  const a = noise[top + left] + u * (noise[top + right] - noise[top + left]);
  const b = noise[bottom + left] + u * (noise[bottom + right] - noise[bottom + left]);
  return a + v * (b - a);
}

function bandY(x) {
  return .83 - .99 * x + .025 * Math.sin(x * 9.5);
}

let dust;
function dustMap() {
  if (dust) return dust;
  dust = document.createElement('canvas');
  dust.width = 384;
  dust.height = 176;
  const c = dust.getContext('2d');
  const image = c.createImageData(dust.width, dust.height);
  for (let px = 0; px < dust.width; px++) {
    const x = px / dust.width;
    const center = bandY(x);
    const core = Math.exp(-((x - .31) ** 2) * 21);
    for (let py = 0; py < dust.height; py++) {
      const y = py / dust.height;
      const broad = cloud(x * 11 + 13, y * 4);
      const wrinkle = cloud(x * 31 + broad, y * 13 + 5);
      const fleck = cloud(x * 96 + 17, y * 37 - 2) * .65 + cloud(x * 187, y * 78) * .35;
      const distance = y - center + (broad - .5) * .19 + (wrinkle - .5) * .065;
      const spread = Math.exp(-distance * distance * 39);
      const light = Math.exp(-distance * distance * 110);
      const split = distance - .022 + .026 * Math.sin(17 * x) + (wrinkle - .5) * .065;
      const rupture = smooth(.20, .79, cloud(x * 17 + 37.1, y * 6 + 1.8));
      const rift = 1 - (.16 + .65 * rupture) * Math.exp(-split * split * 880);
      const structure = .11 + .77 * wrinkle + .60 * fleck;
      const pocket = .57 + .68 * cloud(8 * x + 22, 4 * y + 1);
      const warm = Math.min(1, (.27 + .73 * core) * light * wrinkle * 2);
      const alpha = (spread * .058 + light * .30 * structure * (.55 + .45 * core)) * rift * pocket
        * (.60 + .40 * broad) * (1 - smooth(.66, 1, y));
      const index = (py * dust.width + px) * 4;
      image.data[index] = 75 + 109 * warm;
      image.data[index + 1] = 114 + 45 * warm;
      image.data[index + 2] = 171 - 30 * warm;
      image.data[index + 3] = 255 * alpha;
    }
  }
  c.putImageData(image, 0, 0);
  return dust;
}

const brushes = new Map();
function starBrush(color, rays) {
  const key = color * 2 + Number(rays);
  if (brushes.has(key)) return brushes.get(key);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 96;
  const c = tile.getContext('2d');
  c.translate(48, 48);
  const tint = spectrum[color];
  const point = c.createRadialGradient(0, 0, 0, 0, 0, 47);
  point.addColorStop(0, '#fffffa');
  point.addColorStop(.075, '#fffcf5');
  point.addColorStop(.14, 'rgba(' + tint + ',.93)');
  point.addColorStop(.21, 'rgba(' + tint + ',.35)');
  point.addColorStop(.36, 'rgba(' + tint + ',.12)');
  point.addColorStop(.65, 'rgba(' + tint + ',.033)');
  point.addColorStop(1, 'rgba(' + tint + ',0)');
  c.fillStyle = point;
  c.fillRect(-48, -48, 96, 96);
  if (rays) {
    // The very brightest stars alone resolve a small diffraction cross.
    c.rotate(.16);
    const beam = c.createLinearGradient(-44, 0, 44, 0);
    beam.addColorStop(0, 'rgba(' + tint + ',0)');
    beam.addColorStop(.43, 'rgba(' + tint + ',.36)');
    beam.addColorStop(.50, 'rgba(' + tint + ',.95)');
    beam.addColorStop(.57, 'rgba(' + tint + ',.36)');
    beam.addColorStop(1, 'rgba(' + tint + ',0)');
    c.fillStyle = beam;
    c.fillRect(-44, -1, 88, 2);
    c.rotate(Math.PI / 2);
    c.scale(.76, 1);
    c.fillRect(-44, -1, 88, 2);
  }
  brushes.set(key, tile);
  return tile;
}

// An irregular, recognizable foreground preserves its composition on narrow
// screens. Their companions sit off-axis, at ordinary angular separations.
const foreground = [
  [.114, .185, 15.5, 1], [.143, .199, 7, 3], [.196, .279, 9, 2],
  [.265, .218, 10.5, 3], [.286, .258, 5.5, 1], [.346, .340, 18.5, 0],
  [.383, .310, 7, 2], [.522, .212, 8.5, 1], [.600, .318, 12, 4],
  [.619, .338, 5.4, 3], [.670, .183, 10.5, 2], [.807, .444, 15.5, 0],
  [.852, .468, 7, 2], [.900, .375, 9.5, 3],
];

export function drawStarSky(ctx, width, height, intensity) {
  if (intensity <= 0 || width <= 0 || height <= 0) return;
  const depth = Math.min(height * .73, width < 650 ? 440 : 780);
  ctx.save();
  ctx.globalAlpha = intensity;
  ctx.drawImage(dustMap(), 0, 0, width, depth);
  const rng = generator(387944);
  const count = Math.round(Math.min(4400, Math.max(280, width * depth / 355)));
  for (let i = 0; i < count; i++) {
    const x = rng();
    const y = i % 3 === 0 ? rng() : bandY(x) + (rng() + rng() + rng() - 1.5) * .19;
    const magnitude = rng(), color = rng(), exposure = rng();
    if (y <= 0 || y >= 1) continue;
    const visible = 1 - smooth(.61, 1, y);
    const inRift = Math.abs(y - bandY(x) - .025 - .031 * Math.sin(x * 17)) < .025;
    const alpha = visible * (.23 + .70 * magnitude) * (inRift ? .47 : 1);
    if (alpha < .04) continue;
    // Faint points are subpixel disks with proper edge coverage at the actual
    // drawing scale. Brighter points also get the lens's wider optical halo.
    const tone = color < .11 ? 0 : color < .32 ? 1 : color < .74 ? 2 : color < .91 ? 3 : 4;
    ctx.globalAlpha = intensity * alpha;
    if (magnitude < .945) {
      ctx.fillStyle = 'rgb(' + spectrum[tone] + ')';
      ctx.beginPath();
      ctx.arc(x * width, y * depth, .34 + .59 * magnitude * magnitude + .13 * exposure, 0, tau);
      ctx.fill();
    } else {
      const diameter = 6 + 5 * exposure;
      ctx.drawImage(starBrush(tone, false), x * width - diameter / 2, y * depth - diameter / 2, diameter, diameter);
    }
  }
  const scale = width < 650 ? .81 : 1;
  for (const [x, y, diameter, tone] of foreground) {
    const size = diameter * scale;
    ctx.globalAlpha = intensity;
    ctx.drawImage(starBrush(tone, diameter > 14), x * width - size / 2, y * depth - size / 2, size, size);
  }
  ctx.restore();
}

// Times are staggered within a single shower. A major meteor can leave a
// cooling, slightly drifting train after its brilliant head burns out.
const shower = [
  // launch, origin x/y, path length, downward angle, lifetime, brightness
  [-.36, .62, .075, 1.00, .39, 1.04, 1.00],
  [.86, .39, .12, .54, .55, .77, .63],
  [3.76, .82, .085, .76, .58, .74, .77],
  [6.28, .47, .126, .94, .41, .94, .87],
  [8.67, .65, .065, .45, .36, .60, .53],
  [11.57, .57, .090, 1.22, .54, 1.18, 1.00],
  [12.45, .24, .115, .42, .65, .62, .53],
  [15.80, .76, .088, .82, .73, .84, .79],
  [19.30, .49, .095, 1.00, .43, 1.08, .93],
];

function taperedTrail(ctx, length, width, stops) {
  const gradient = ctx.createLinearGradient(-length, 0, 0, 0);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(-length, 0);
  ctx.quadraticCurveTo(-length * .44, -width * .32, -length * .12, -width * .72);
  ctx.quadraticCurveTo(0, -width, .45, 0);
  ctx.quadraticCurveTo(0, width, -length * .12, width * .72);
  ctx.quadraticCurveTo(-length * .44, width * .32, -length, 0);
  ctx.fill();
}

const vaporStops = [[0, 'rgba(94,128,211,0)'], [.34, 'rgba(106,141,206,.024)'],
  [.78, 'rgba(139,197,250,.11)'], [.97, 'rgba(165,228,250,.22)'], [1, 'rgba(220,247,255,.03)']];
const coreStops = [[0, 'rgba(106,133,213,0)'], [.27, 'rgba(143,170,237,.16)'],
  [.7, 'rgba(149,225,255,.65)'], [.94, 'rgba(246,250,239,.94)'], [1, '#fff4d9']];
const wakeStops = [[0, 'rgba(140,152,204,0)'], [.27, 'rgba(137,167,217,.29)'],
  [.75, 'rgba(185,200,216,.46)'], [1, 'rgba(228,201,173,0)']];

export function drawMeteorSky(ctx, width, height, timeSeconds, intensity) {
  if (intensity <= 0 || width <= 0 || height <= 0) return;
  const period = 22.5;
  const span = Math.min(width * .37, height * .43, 440);
  ctx.save();
  for (const [start, x, y, distance, angle, flight, brightness] of shower) {
    const age = ((timeSeconds - start) % period + period) % period;
    const after = Math.max(0, age - flight);
    if (age > flight + .72 * brightness) continue;
    const travel = Math.min(1, age / flight);
    const length = span * distance;
    const progress = travel * (.86 + .14 * travel);
    const tail = length * Math.min(progress, .63 + .12 * brightness) * (1 - .22 * after);
    if (tail < .5) continue;
    ctx.save();
    ctx.translate(x * width - length * progress * Math.cos(angle),
      y * height + length * progress * Math.sin(angle) + after * 3.5);
    ctx.rotate(Math.PI - angle);
    const widthScale = width < 500 ? .77 : 1;
    if (after === 0) {
      const light = smooth(0, .19, travel) * (1 - smooth(.72, 1, travel));
      ctx.globalAlpha = intensity * light * brightness;
      taperedTrail(ctx, tail, 4.1 * widthScale * brightness, vaporStops);
      taperedTrail(ctx, tail * .95, 1.38 * widthScale * brightness, coreStops);
      const head = (16 + 9 * brightness) * widthScale;
      ctx.drawImage(starBrush(1, false), -head / 2, -head / 2, head, head);
      if (brightness > .8 && travel > .4) {
        ctx.fillStyle = '#ffd8ac';
        ctx.globalAlpha *= .68;
        ctx.beginPath();
        ctx.arc(-tail * .12, widthScale * 1.45, .7 * widthScale, 0, tau);
        ctx.fill();
      }
    }
    const lingering = after === 0 ? smooth(.66, 1, travel) : 1 - smooth(0, .72 * brightness, after);
    if (lingering > 0) {
      ctx.globalAlpha = intensity * lingering * brightness * .61;
      taperedTrail(ctx, tail, (.74 + after) * widthScale, wakeStops);
    }
    ctx.restore();
  }
  ctx.restore();
}
