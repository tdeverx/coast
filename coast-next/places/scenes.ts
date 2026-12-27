// Rows that are a place instead of cards, drawn on one canvas. Ideas only: what gets approved moves into the kit, with its numbers explained there.
import { cornered, pin } from '../../coastal/elements/leaning';

export type Film = { id: string; name: string; line: string; wide: string; tall: string };
type Loaded = Film & { full?: HTMLImageElement; poster?: HTMLImageElement; soft?: HTMLCanvasElement; tone: [number, number, number] };
export type View = { pen: CanvasRenderingContext2D; w: number; h: number; films: Loaded[]; corner: number; at: number; /** What the sidebar covers at the end. */ end: number };
/** `x` and `y` are where the pointer is, `near` how much someone is there, from 0 to 1. */
export type Hand = { x: number; y: number; near: number; down: boolean };
export type Scene = {
  /** A moment later. Gives back which film counts now. */
  step: (view: View, hand: Hand, dt: number) => number | undefined;
  draw: (view: View, hand: Hand) => void;
  /** Which film is there, for a press. `true` when the press was for the scene itself. */
  press?: (view: View, x: number, y: number) => number | true | undefined;
  drop?: (view: View, moved: boolean) => void;
  /** What its button does. */
  go?: (view: View) => void;
  /** It still moves although nobody is there. */
  busy?: () => boolean;
};
const TURN = Math.PI * 2, mix = (a: number, b: number, much: number) => a + (b - a) * much, clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n)), soft = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const rgb = ([r, g, b]: number[], alpha = 1, much = 1) => `rgba(${r! * much},${g! * much},${b! * much},${alpha})`;
const seed = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const cover = (pen: CanvasRenderingContext2D, one: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) => { const much = Math.max(w / one.width, h / one.height), cw = w / much, ch = h / much; pen.drawImage(one, (one.width - cw) / 2, (one.height - ch) / 2, cw, ch, x, y, w, h); };
const wrap = (n: number, all: number) => ((n % all) + all) % all;

/** A dark room with one screen. Going along it changes what is on, and the light of it falls on everyone. */
const cinema = (): Scene => {
  let from = 0, to = 0, much = 1, time = 0;
  const seats = [0, 1, 2].flatMap((row) => Array.from({ length: 34 }, (_, i) => ({ row, i, who: seed(row * 50 + i) > [0.62, 0.7, 0.8][row]!, tall: seed(row * 90 + i * 3), side: seed(i * 7 + row) - 0.5 })));
  return {
    busy: () => much < 1,
    step: ({ films, w }, hand, dt) => {
      time += dt; much = Math.min(1, much + dt / 0.7);
      const on = hand.near > 0.5 ? clamp(Math.floor((hand.x / w) * films.length), 0, films.length - 1) : to;
      if (on !== to && much > 0.35) { from = to; to = on; much = 0; }
      return to;
    },
    draw: ({ pen, w, h, films, corner }) => {
      const flick = 1 + Math.sin(time * 21) * 0.012 + Math.sin(time * 7.3) * 0.014, high = Math.min(h * 0.68, (w * 0.86) / 1.78), wide = high * 1.78, x = (w - wide) / 2, y = h * 0.05;
      const both = [[films[from]!, 1 - soft(much)], [films[to]!, soft(much)]] as const, tone = [0, 1, 2].map((i) => both.reduce((sum, [one, share]) => sum + one.tone[i]! * share, 0));
      // What the screen throws into the room.
      for (const [one, share] of both) if (one.soft && share) {
        pen.globalAlpha = 0.34 * share * flick; pen.drawImage(one.soft, x - wide * 0.55, y - high * 0.6, wide * 2.1, high * 2.2);
      }
      pen.globalAlpha = 1;
      const room = pen.createRadialGradient(w / 2, y + high * 0.55, wide * 0.3, w / 2, y + high * 0.55, wide * 1.02);
      room.addColorStop(0, 'rgba(0,0,0,0)'); room.addColorStop(1, 'rgba(0,0,0,1)'); pen.fillStyle = room; pen.fillRect(0, 0, w, h);
      for (const [one, share] of both) if (one.full && share) { pen.globalAlpha = share; pin(pen, { x, y, width: wide, height: high }, corner, one.full); }
      pen.globalAlpha = 1;
      // The seats, the last row nearest.
      for (const { row, i, who, tall, side } of seats) {
        const size = h * [0.085, 0.12, 0.17][row]!, step = size * 1.24, middle = w / 2 + (i - 16.5 + (row % 2 ? 0.5 : 0)) * step, top = h * [0.82, 0.88, 0.95][row]!;
        if (middle < -size || middle > w + size) continue;
        const away = Math.abs(middle - w / 2) / (wide * 0.85), light = clamp(1 - away * away) * [0.95, 0.75, 0.55][row]! * flick;
        const body = pen.createLinearGradient(0, top - size * 0.7, 0, top + size * 0.5); body.addColorStop(0, rgb(tone, 1, light * 1.15)); body.addColorStop(0.07, rgb(tone, 1, light * 0.42)); body.addColorStop(0.5, rgb(tone, 1, light * 0.12)); body.addColorStop(1, '#000');
        if (who) {
          const r = size * 0.27, hx = middle + side * size * 0.2, hy = top - size * (0.24 + tall * 0.14);
          const hair = pen.createLinearGradient(0, hy - r, 0, hy + r); hair.addColorStop(0, rgb(tone, 1, light * 1.3)); hair.addColorStop(0.25, rgb(tone, 1, light * 0.3)); hair.addColorStop(1, '#000');
          pen.fillStyle = hair; pen.beginPath(); pen.ellipse(hx, hy, r * 0.88, r, 0, 0, TURN); pen.fill();
          pen.fillStyle = '#000'; pen.beginPath(); pen.ellipse(hx, hy + r * 1.9, r * 1.9, r * 1.1, 0, 0, TURN); pen.fill();
        }
        pen.fillStyle = body; cornered(pen, { x: middle - size * 0.54, y: top, width: size * 1.08, height: size * 1.5 }, size * 0.2); pen.fill();
      }
    },
    press: ({ w, h }, x, y) => { const high = h * 0.68, wide = high * 1.78; return Math.abs(x - w / 2) < wide / 2 && y < h * 0.7 ? to : undefined; },
  };
};

/** A road at night with what to watch on the boards beside it. Further left or right steers. */
const road = (): Scene => {
  const GAP = 5.2, SEEN = 9; let went = 0, steer = 0, fast = 0, where: { of: number; x: number; y: number; w: number; h: number }[] = [];
  return {
    busy: () => fast > 0.01,
    step: ({ films, w }, hand, dt) => {
      fast += (hand.near * (hand.down ? 2.6 : 1) - fast) * Math.min(1, dt * 2.2); went += dt * fast * 5.4;
      steer += ((hand.near > 0.5 ? (hand.x / w - 0.5) * 2 : 0) - steer) * Math.min(1, dt * 2.5);
      return wrap(Math.ceil((went + 2.2) / GAP), films.length);
    },
    draw: ({ pen, w, h, films, corner }) => {
      const level = h * 0.46, unit = h * 1.02, eye = steer * 1.7, put = (x: number, y: number, z: number) => [w / 2 + ((x - eye) * unit) / z - steer * w * 0.05, level + ((1.25 - y) * unit) / z] as const;
      const first = Math.ceil((went + 1.35) / GAP), next = films[wrap(first, films.length)]!;
      // Dusk in the colours of what comes next.
      if (next.soft) { pen.globalAlpha = 0.42; pen.drawImage(next.soft, 0, level - h * 0.6, w, h * 0.66); pen.globalAlpha = 1; }
      const sky = pen.createLinearGradient(0, 0, 0, level); sky.addColorStop(0, '#000'); sky.addColorStop(0.55, 'rgba(0,0,0,.62)'); sky.addColorStop(1, 'rgba(0,0,0,.12)'); pen.fillStyle = sky; pen.fillRect(0, 0, w, level);
      pen.fillStyle = '#000'; pen.beginPath(); pen.moveTo(0, level); for (let i = 0; i <= 40; i++) pen.lineTo((i / 40) * w, level - h * (0.018 + 0.05 * seed(i + 3) * (0.4 + Math.abs(i - 20) / 20))); pen.lineTo(w, level); pen.fill();
      pen.fillStyle = '#040405'; pen.fillRect(0, level, w, h - level);
      const strip = (x: number, wide: number, z: number, long: number, color: string) => { const a = put(x - wide / 2, 0, z), b = put(x + wide / 2, 0, z), c = put(x + wide / 2, 0, z + long), d = put(x - wide / 2, 0, z + long); pen.fillStyle = color; pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.lineTo(...c); pen.lineTo(...d); pen.fill(); };
      strip(0, 4.6, 0.8, 80, '#101013');
      const lamp = pen.createRadialGradient(w / 2, h * 1.02, 0, w / 2, h * 1.02, h * 0.62); lamp.addColorStop(0, 'rgba(255,236,200,.22)'); lamp.addColorStop(1, 'rgba(255,236,200,0)'); pen.fillStyle = lamp; pen.fillRect(0, level, w, h - level);
      for (const side of [-2.15, 2.15]) strip(side, 0.07, 0.8, 80, 'rgba(255,255,255,.34)');
      for (let i = 26; i >= 0; i--) { const z = i * 1.6 - wrap(went, 1.6) + 0.9; if (z > 0.8) strip(0, 0.1, z, 0.7, `rgba(255,246,224,${clamp(1.1 - z / 30) * 0.85})`); }
      where = [];
      for (let i = SEEN; i >= 0; i--) {
        const n = first + i, z = n * GAP - went, side = n % 2 ? 1 : -1, of = wrap(n, films.length), one = films[of]!;
        if (z < 1.35) continue;
        const fog = clamp(1 - (z - 4) / (GAP * SEEN - 4)), leaves = clamp((z - 1.35) / 0.7), wide = 3.5, high = wide / 1.78, x = side * 4.35 - wide / 2, bottom = 0.75, [ax, ay] = put(x, bottom + high, z), [bx, by] = put(x + wide, bottom, z);
        pen.globalAlpha = fog * leaves; pen.fillStyle = '#19191c';
        for (const leg of [0.24, 0.76]) { const [lx, ly] = put(x + wide * leg, bottom, z), [, ground] = put(0, 0, z); pen.fillRect(lx - (0.05 * unit) / z, ly, (0.1 * unit) / z, ground - ly); }
        const spot = { x: ax, y: ay, width: bx - ax, height: by - ay }, round = Math.min(corner * 1.4, spot.height * 0.09);
        if (one.soft) { const glow = spot.width * 0.2; pen.globalAlpha = fog * leaves * 0.28; const [, ground] = put(0, 0, z); pen.drawImage(one.soft, ax - glow, ground - spot.height * 0.1, spot.width + 2 * glow, spot.height * 0.5); }
        pen.globalAlpha = fog * leaves;
        if (one.full) pin(pen, spot, round, one.full);
        pen.globalAlpha = 1; where.push({ of, x: ax, y: ay, w: spot.width, h: spot.height });
      }
    },
    press: (_, x, y) => where.toReversed().find((one) => x > one.x && x < one.x + one.w && y > one.y && y < one.y + one.h)?.of,
  };
};

/** All of it is there, but dark. The pointer is a torch, and something looks back. */
const torch = (): Scene => {
  let x = -1, y = 0, time = 0, sheet: HTMLCanvasElement | undefined, lit = 0; const awake = Array.from({ length: 7 }, () => 1);
  const wallOf = ({ w, h, films }: View) => { const high = h * 0.43, wide = high / 1.5, gap = high * 0.1, many = Math.ceil(w / (wide + gap)) + 1; return Array.from({ length: many * 2 }, (_, i) => { const row = i % 2, column = Math.floor(i / 2); return { of: (column * 2 + row * 5 + (column >> 2)) % films.length, x: column * (wide + gap) - (row ? wide * 0.5 : wide * 0.08), y: h * 0.03 + row * (high + gap), width: wide, height: high, lean: (seed(i + 4) - 0.5) * 0.09 }; }); };
  const eyes = ({ w, h }: View) => awake.map((_, i) => ({ x: w * (0.09 + i * 0.137 + seed(i) * 0.05), y: h * (0.2 + seed(i * 3 + 1) * 0.6), size: h * (0.011 + seed(i + 9) * 0.008) }));
  return {
    busy: () => lit > 0.02,
    step: (view, hand, dt) => {
      const { w, h } = view, fresh = x < 0; if (fresh) { x = w * 0.42; y = h * 0.42; }
      time += dt; lit = hand.near; const there = hand.near > 0.3, ease = Math.min(1, dt * 9);
      if (there) { x += (hand.x - x) * ease; y += (hand.y - y) * ease; }
      eyes(view).forEach((eye, i) => { const seen = Math.hypot(eye.x - x, eye.y - y) < h * 0.42; if (fresh) awake[i] = seen ? 0 : 1; awake[i] = clamp(awake[i]! + (seen ? -dt * 9 : dt * 0.7)); });
      return wallOf(view).find((one) => x > one.x && x < one.x + one.width && y > one.y && y < one.y + one.height)?.of;
    },
    draw: (view) => {
      const { pen, w, h, films, corner } = view; sheet ??= document.createElement('canvas');
      const sharp = pen.getTransform().a; if (sheet.width !== Math.round(w * sharp) || sheet.height !== Math.round(h * sharp)) { sheet.width = Math.round(w * sharp); sheet.height = Math.round(h * sharp); }
      const on = sheet.getContext('2d')!, shake = Math.sin(time * 5) * h * 0.004, r = h * 0.44; on.setTransform(sharp, 0, 0, sharp, 0, 0); on.globalCompositeOperation = 'source-over'; on.clearRect(0, 0, w, h);
      for (const spot of wallOf(view)) { const one = films[spot.of]!.poster; if (!one) continue; on.save(); on.translate(spot.x + spot.width / 2, spot.y + spot.height / 2); on.rotate(spot.lean); pin(on, { x: -spot.width / 2, y: -spot.height / 2, width: spot.width, height: spot.height }, corner, one); on.restore(); }
      on.globalCompositeOperation = 'destination-in';
      const beam = on.createRadialGradient(x, y + shake, 0, x + (x - w / 2) * 0.05, y + shake, r); beam.addColorStop(0, 'rgba(0,0,0,1)'); beam.addColorStop(0.5, 'rgba(0,0,0,.86)'); beam.addColorStop(0.74, 'rgba(0,0,0,.34)'); beam.addColorStop(1, 'rgba(0,0,0,.045)'); on.fillStyle = beam; on.fillRect(0, 0, w, h);
      pen.drawImage(sheet, 0, 0, w, h);
      const warm = pen.createRadialGradient(x, y, 0, x, y, r); warm.addColorStop(0, 'rgba(255,225,170,.13)'); warm.addColorStop(1, 'rgba(255,225,170,0)'); pen.fillStyle = warm; pen.fillRect(0, 0, w, h);
      eyes(view).forEach((eye, i) => { const blink = Math.sin(time * 0.9 + i * 2.1) > 0.985 ? 0.1 : 1, open = awake[i]! * blink; if (open < 0.05) return; const look = Math.atan2(y - eye.y, x - eye.x);
        for (const side of [-1, 1]) { pen.fillStyle = `rgba(255,214,120,${0.75 * awake[i]!})`; pen.beginPath(); pen.ellipse(eye.x + side * eye.size * 1.7, eye.y, eye.size, eye.size * open, 0, 0, TURN); pen.fill(); pen.fillStyle = '#000'; pen.beginPath(); pen.ellipse(eye.x + side * eye.size * 1.7 + Math.cos(look) * eye.size * 0.4, eye.y + Math.sin(look) * eye.size * 0.4 * open, eye.size * 0.3, eye.size * 0.6 * open, 0, 0, TURN); pen.fill(); } });
    },
    press: (view, px, py) => wallOf(view).find((one) => px > one.x && px < one.x + one.width && py > one.y && py < one.y + one.height)?.of,
  };
};

/** What is under it is a surprise until someone has rubbed it off. */
const scratch = (): Scene => {
  const covers: { sheet: HTMLCanvasElement; left: number; gone: number }[] = []; let last: { x: number; y: number } | undefined, dust: { x: number; y: number; vx: number; vy: number; life: number; size: number }[] = [];
  const spots = ({ w, h, films, end }: View) => { const high = h * 0.94, wide = high / 1.5, gap = 16, many = Math.min(films.length, Math.max(1, Math.floor((w - 24 - end + gap) / (wide + gap)))); return Array.from({ length: many }, (_, i) => ({ of: i, x: 24 + i * (wide + gap), y: (h - high) / 2, width: wide, height: high })); };
  const foil = (i: number, wide: number, high: number) => {
    const sheet = Object.assign(document.createElement('canvas'), { width: Math.round(wide), height: Math.round(high) }), on = sheet.getContext('2d')!, shine = on.createLinearGradient(0, 0, wide, high);
    [['0', '#8d8f98'], ['.24', '#d5d7de'], ['.42', '#a2a4ad'], ['.62', '#e6e7ec'], ['.8', '#9b9da6'], ['1', '#c3c5cd']].forEach(([at, color]) => shine.addColorStop(Number(at), color!)); on.fillStyle = shine; on.fillRect(0, 0, wide, high);
    on.fillStyle = 'rgba(255,255,255,.16)'; for (let n = 0; n < 900; n++) on.fillRect(seed(n + i * 77) * wide, seed(n * 3 + i) * high, 1.4, 1.4);
    on.fillStyle = 'rgba(30,30,38,.34)'; on.font = `800 ${wide * 0.62}px Inter Variable, Inter, system-ui`; on.textAlign = 'center'; on.textBaseline = 'middle'; on.fillText('?', wide / 2, high / 2);
    return { sheet, left: 1, gone: 0 };
  };
  return {
    busy: () => dust.length > 0 || covers.some((one) => one.gone > 0 && one.gone < 1),
    step: (view, hand, dt) => {
      let on: number | undefined;
      spots(view).forEach((spot, i) => {
        const cover = (covers[i] ??= foil(i, spot.width, spot.height)), inside = hand.near > 0.05 && hand.x > spot.x && hand.x < spot.x + spot.width && hand.y > spot.y && hand.y < spot.y + spot.height;
        if (cover.gone) cover.gone = Math.min(1, cover.gone + dt / 0.6);
        if (!inside) return; on = i;
        if (!last || cover.gone || Math.hypot(hand.x - last.x, hand.y - last.y) < 0.5) return;
        const pen = cover.sheet.getContext('2d', { willReadFrequently: true })!; pen.globalCompositeOperation = 'destination-out'; pen.lineCap = 'round'; pen.lineJoin = 'round'; pen.lineWidth = spot.width * 0.24; pen.beginPath(); pen.moveTo(last.x - spot.x, last.y - spot.y); pen.lineTo(hand.x - spot.x, hand.y - spot.y); pen.stroke();
        for (let n = 0; n < 3; n++) dust.push({ x: hand.x, y: hand.y, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 60, life: 1, size: 1 + Math.random() * 2.4 });
        const { width, height } = cover.sheet, data = pen.getImageData(0, 0, width, height).data; let left = 0, all = 0; for (let n = 3; n < data.length; n += 4 * 97) { all++; if (data[n]! > 60) left++; } cover.left = left / all; if (cover.left < 0.45) cover.gone = 0.01;
      });
      last = hand.near > 0.05 ? { x: hand.x, y: hand.y } : undefined;
      dust = dust.filter((one) => { one.life -= dt * 1.5; one.vy += 420 * dt; one.x += one.vx * dt; one.y += one.vy * dt; return one.life > 0; }).slice(-160);
      return on !== undefined && covers[on]!.gone > 0 ? on : -1;
    },
    draw: (view) => {
      const { pen, films, corner } = view;
      spots(view).forEach((spot, i) => { const one = films[i]!.poster, cover = (covers[i] ??= foil(i, spot.width, spot.height)); if (one) pin(pen, spot, corner, one); else return;
        if (cover.gone < 1) { pen.save(); cornered(pen, spot, corner); pen.clip(); pen.globalAlpha = 1 - soft(cover.gone); pen.drawImage(cover.sheet, spot.x, spot.y, spot.width, spot.height); pen.restore(); } });
      for (const one of dust) { pen.fillStyle = `rgba(214,216,224,${clamp(one.life)})`; pen.fillRect(one.x, one.y, one.size, one.size); }
    },
    press: (view, x, y) => { const on = spots(view).find((one) => x > one.x && x < one.x + one.width && y > one.y && y < one.y + one.height)?.of; return on === undefined ? undefined : covers[on]?.gone ? on : true; },
  };
};

/** A seat by the window, and one place after another goes by outside. */
const train = (): Scene => {
  let went = 0, fast = 0, time = 0, seam: HTMLCanvasElement | undefined;
  return {
    busy: () => fast > 0.01,
    step: ({ films }, hand, dt) => { fast += (hand.near * (hand.down ? 3 : 1) - fast) * Math.min(1, dt * 1.6); went += dt * fast * 0.16; time += dt * fast; return wrap(Math.floor(went + 0.5), films.length); },
    draw: ({ pen, w, h, films, end }) => {
      const rock = Math.sin(time * 5.1) * 1.2 * fast + Math.sin(time * 11.7) * 0.5 * fast, gap = h * 0.075, room = w - end + gap, many = Math.max(1, Math.round(room / (h * 1.3))), wide = (room - gap * (many + 1)) / many, long = wide + gap, top = h * 0.06, high = h * 0.74, out = gap + wide / 2 - went * long;
      const panes = Array.from({ length: many }, (_, i) => ({ x: gap + i * (wide + gap), y: top, width: wide, height: high })), now = films[wrap(Math.floor(went + 0.5), films.length)]!;
      const wall = pen.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, '#0b0b0d'); wall.addColorStop(0.8, '#141417'); wall.addColorStop(1, '#050506'); pen.fillStyle = wall; pen.fillRect(0, 0, w, h);
      pen.save(); pen.beginPath(); const paths = new Path2D(); for (const one of panes) paths.roundRect(one.x, one.y, one.width, one.height, h * 0.075); pen.clip(paths);
      const begin = Math.floor(-out / long - 0.75);
      for (let n = begin; n < begin + Math.ceil(w / long) + 3; n++) {
        const one = films[wrap(n, films.length)]!; if (!one.full) continue;
        // Each place runs into the next.
        const x = out + (n - 0.5) * long, over = long * 0.2; seam ??= document.createElement('canvas'); const sharp = pen.getTransform().a, sw = Math.round((long + over) * sharp), sh = Math.round((high + h * 0.12) * sharp); if (seam.width !== sw || seam.height !== sh) { seam.width = sw; seam.height = sh; }
        const on = seam.getContext('2d')!; on.globalCompositeOperation = 'source-over'; on.clearRect(0, 0, sw, sh); cover(on, one.full, 0, 0, sw, sh); on.globalCompositeOperation = 'destination-in'; const melt = on.createLinearGradient(0, 0, over * sharp, 0); for (let i = 0; i <= 6; i++) melt.addColorStop(i / 6, `rgba(0,0,0,${soft(i / 6)})`); on.fillStyle = melt; on.fillRect(0, 0, sw, sh);
        pen.drawImage(seam, x - over / 2, top - h * 0.06 + rock, long + over, high + h * 0.12);
      }
      // What stands right by the track is only a dark blur.
      for (let n = 0; n < 5; n++) { const px = wrap(n * w * 0.47 - time * w * 1.35 + seed(n) * 90, w * 2.35) - w * 0.2, pw = h * (0.02 + 0.03 * seed(n + 5)), pole = pen.createLinearGradient(px - pw * 2, 0, px + pw * 3, 0); pole.addColorStop(0, 'rgba(0,0,0,0)'); pole.addColorStop(0.5, `rgba(0,0,0,${0.55 * fast})`); pole.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = pole; pen.fillRect(px - pw * 2, top, pw * 5, high); }
      const glass = pen.createLinearGradient(0, top, w * 0.3, top + high); glass.addColorStop(0, 'rgba(255,255,255,.10)'); glass.addColorStop(0.3, 'rgba(255,255,255,.015)'); glass.addColorStop(1, 'rgba(0,0,0,.22)'); pen.fillStyle = glass; pen.fillRect(0, top, w, high); pen.restore();
      pen.lineWidth = h * 0.012; pen.strokeStyle = '#26262b'; pen.stroke(paths); pen.lineWidth = 1; pen.strokeStyle = 'rgba(255,255,255,.12)'; pen.stroke(paths);
      // The light from outside on the table.
      if (now.soft) { pen.save(); pen.globalAlpha = 0.5; const y = top + high + h * 0.07; pen.beginPath(); pen.rect(0, y, w, h - y); pen.clip(); pen.translate(0, y * 2 - top * 0.4); pen.scale(1, -1); for (const one of panes) pen.drawImage(now.soft, one.x - gap * 0.5, y - high * 0.16, one.width + gap, high * 0.7); pen.restore(); const fade = pen.createLinearGradient(0, y, 0, h); fade.addColorStop(0, 'rgba(0,0,0,.15)'); fade.addColorStop(1, '#000'); pen.fillStyle = fade; pen.fillRect(0, y, w, h - y); pen.fillStyle = 'rgba(255,255,255,.14)'; pen.fillRect(0, y, w, 1); }
    },
    press: ({ films, w, h, end }, x) => { const gap = h * 0.075, room = w - end + gap, many = Math.max(1, Math.round(room / (h * 1.3))), long = (room - gap) / many; return wrap(Math.floor(went + (x - gap) / long), films.length); },
  };
};

/** Nothing weighs anything. They can be caught, and thrown at each other. */
const floating = (): Scene => {
  type Body = { x: number; y: number; vx: number; vy: number; a: number; va: number; size: number }; let bodies: Body[] = [], held = -1, last = { x: 0, y: 0 }, fast = 0, size_ = 0; const stars = Array.from({ length: 90 }, (_, i) => [seed(i), seed(i + 200), 0.4 + seed(i + 400) * 1.1] as const);
  const inside = (one: Body, x: number, y: number) => { const c = Math.cos(-one.a), s = Math.sin(-one.a), dx = x - one.x, dy = y - one.y; return Math.abs(dx * c - dy * s) < one.size / 3 && Math.abs(dx * s + dy * c) < one.size / 2; };
  const make = ({ w, h, films, end }: View) => { if (bodies.length && size_ === w) return; size_ = w; const many = Math.min(films.length, Math.max(4, Math.round((w - end) / 165))); bodies = Array.from({ length: many }, (_, i) => ({ x: ((i + 0.5) / many) * (w - end), y: h * (0.3 + 0.4 * seed(i + 2)), vx: (seed(i) - 0.5) * 34, vy: (seed(i + 7) - 0.5) * 26, a: (seed(i + 3) - 0.5) * 0.7, va: (seed(i + 5) - 0.5) * 0.24, size: Math.min(h * (0.4 + 0.16 * seed(i + 11)), (w - end) * 0.42) })); };
  return {
    busy: () => fast > 0.01,
    step: (view, hand, dt) => {
      make(view); const { h } = view, w = view.w - view.end; fast += ((hand.near > 0.05 ? 1 : 0) - fast) * Math.min(1, dt * 1.4);
      if (held >= 0) { const one = bodies[held]!; one.vx = mix(one.vx, (hand.x - last.x) / dt, 0.35); one.vy = mix(one.vy, (hand.y - last.y) / dt, 0.35); one.x += hand.x - last.x; one.y += hand.y - last.y; one.va *= 0.96; }
      bodies.forEach((one, i) => {
        if (i !== held) { one.x += one.vx * dt * fast; one.y += one.vy * dt * fast; } one.a += one.va * dt * fast;
        const speed = Math.hypot(one.vx, one.vy); if (speed > 46) { one.vx *= 1 - dt * 0.9; one.vy *= 1 - dt * 0.9; }
        const r = one.size * 0.42; if (one.x < r) { one.x = r; one.vx = Math.abs(one.vx) * 0.9; } if (one.x > w - r) { one.x = w - r; one.vx = -Math.abs(one.vx) * 0.9; } const tall = one.size * 0.54; if (one.y < tall) { one.y = tall; one.vy = Math.abs(one.vy) * 0.9; } if (one.y > h - tall) { one.y = h - tall; one.vy = -Math.abs(one.vy) * 0.9; }
        for (let j = i + 1; j < bodies.length; j++) { const two = bodies[j]!, dx = two.x - one.x, dy = two.y - one.y, far = Math.hypot(dx, dy) || 1, least = (one.size + two.size) * 0.38; if (far >= least) continue; const nx = dx / far, ny = dy / far, push = (least - far) / 2, hit = (two.vx - one.vx) * nx + (two.vy - one.vy) * ny; if (i !== held) { one.x -= nx * push; one.y -= ny * push; } if (j !== held) { two.x += nx * push; two.y += ny * push; } if (hit < 0) { one.vx += hit * nx; one.vy += hit * ny; two.vx -= hit * nx; two.vy -= hit * ny; const spin = clamp((two.vx - one.vx) * -ny + (two.vy - one.vy) * nx, -200, 200) * 0.004; one.va = clamp(one.va + spin, -1.6, 1.6); two.va = clamp(two.va + spin, -1.6, 1.6); } }
      });
      last = { x: hand.x, y: hand.y }; if (held >= 0) return held; const on = bodies.findLastIndex((one) => inside(one, hand.x, hand.y)); return hand.near > 0.3 && on >= 0 ? on : undefined;
    },
    draw: (view, hand) => {
      make(view); const { pen, w, h, films, corner, at } = view;
      for (const [x, y, size] of stars) { pen.fillStyle = `rgba(255,255,255,${0.16 + size * 0.24})`; pen.beginPath(); pen.arc(x * w, y * h, size, 0, TURN); pen.fill(); }
      bodies.forEach((one, i) => { const film = films[i]!; if (!film.poster) return; const lift = i === at && hand.near > 0.3 ? 1.06 : 1, high = one.size * lift, wide = high / 1.5; pen.save(); pen.translate(one.x, one.y); pen.rotate(one.a); if (film.soft && i === at && hand.near > 0.3) { pen.globalAlpha = 0.5; pen.drawImage(film.soft, -wide, -high, wide * 2, high * 2); pen.globalAlpha = 1; } pin(pen, { x: -wide / 2, y: -high / 2, width: wide, height: high }, corner * 0.8, film.poster); pen.restore(); });
    },
    press: (_, x, y) => { held = bodies.findLastIndex((one) => inside(one, x, y)); last = { x, y }; return held >= 0 ? held : undefined; },
    drop: () => { held = -1; },
  };
};

/** The ones someone loves are stars, and those that belong together are one sign in the sky. */
const sky = (): Scene => {
  const shapes = [[[0, 0.1], [0.32, -0.2], [0.62, 0.02], [0.98, -0.28]], [[0, -0.18], [0.44, 0.16], [0.9, -0.06]], [[0, 0.2], [0.4, -0.14], [0.86, 0.06]]]; let time = 0, on = -1, near = shapes.map(() => 0), show = 0, shown = 0; const dust = Array.from({ length: 260 }, (_, i) => [seed(i + 31), seed(i + 531) ** 1.3, 0.3 + seed(i + 931) ** 3 * 1.3, seed(i + 77) * TURN] as const);
  const starsOf = ({ w, h, films, end }: View) => shapes.flatMap((shape, s) => shape.map(([x, y], i) => ({ sign: s, i, of: [0, 4, 7][s]! + i, x: (w - end) * (0.055 + s * 0.325 + x! * 0.24), y: h * (0.42 + y! * 0.72) }))).filter(({ of }) => of < films.length);
  return {
    busy: () => near.some((one) => one > 0.01),
    step: (view, hand, dt) => {
      time += dt; const all = starsOf(view), best = hand.near > 0.2 ? all.map((one) => ({ ...one, far: Math.hypot(one.x - hand.x, one.y - hand.y) })).sort((a, b) => a.far - b.far)[0] : undefined; on = best && best.far < view.h * 0.62 ? best.of : -1;
      near = near.map((one, s) => one + ((best?.sign === s && on >= 0 ? 1 : 0) - one) * Math.min(1, dt * 5)); if (on >= 0 && on !== shown) { show = Math.max(0, show - dt * 7); if (show < 0.05) shown = on; } else show += ((on >= 0 ? 1 : 0) - show) * Math.min(1, dt * 6); return on >= 0 ? on : undefined;
    },
    draw: (view) => {
      const { pen, w, h, films, corner } = view, all = starsOf(view), film = films[shown]!, star = all.find(({ of }) => of === shown);
      const night = pen.createLinearGradient(0, 0, 0, h); night.addColorStop(0, '#000'); night.addColorStop(0.75, '#0a1026'); night.addColorStop(1, '#1a1c3a'); pen.fillStyle = night; pen.fillRect(0, 0, w, h);
      if (film.soft && star && show > 0.01) { pen.globalAlpha = show * 0.55; pen.drawImage(film.soft, star.x - h * 1.3, star.y - h, h * 2.6, h * 2); pen.globalAlpha = 1; const away = pen.createLinearGradient(0, 0, 0, h * 0.3); away.addColorStop(0, '#000'); away.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = away; pen.fillRect(0, 0, w, h * 0.3); }
      for (const [x, y, size, turn] of dust) { pen.fillStyle = `rgba(255,255,255,${0.35 + 0.25 * Math.sin(time * 1.6 + turn)})`; pen.beginPath(); pen.arc(x * w, y * h * 0.92, size, 0, TURN); pen.fill(); }
      shapes.forEach((_, s) => { const sign = all.filter((one) => one.sign === s), much = 0.13 + near[s]! * 0.6; pen.lineWidth = 1 + near[s]!; pen.strokeStyle = `rgba(210,222,255,${much})`; pen.beginPath(); sign.forEach((one, i) => (i ? pen.lineTo(one.x, one.y) : pen.moveTo(one.x, one.y))); pen.stroke();
        for (const one of sign) { const size = h * 0.0075 * (1 + near[s]! * 0.5 + (one.of === on ? 0.6 : 0)), glow = pen.createRadialGradient(one.x, one.y, 0, one.x, one.y, size * 6); glow.addColorStop(0, 'rgba(225,233,255,.65)'); glow.addColorStop(1, 'rgba(225,233,255,0)'); pen.fillStyle = glow; pen.fillRect(one.x - size * 6, one.y - size * 6, size * 12, size * 12); pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(one.x, one.y, size, 0, TURN); pen.fill(); } });
      const hills = (base: number, high: number, many: number, color: string, k: number) => { pen.fillStyle = color; pen.beginPath(); pen.moveTo(0, h); for (let i = 0; i <= many; i++) { const x = (i / many) * w; pen.lineTo(x, h * base - h * high * (0.5 + 0.5 * Math.sin(i * 0.55 + k) * Math.sin(i * 0.21 + k * 2))); } pen.lineTo(w, h); pen.fill(); }; hills(0.97, 0.1, 60, '#05060d', 1); hills(1, 0.05, 60, '#000', 4);
      if (film.poster && star && show > 0.02) { const high = h * 0.5 * (0.86 + 0.14 * show), wide = high / 1.5, right = star.x + h * 0.07 + wide < w - view.end; pen.globalAlpha = show; pin(pen, { x: right ? star.x + h * 0.06 : star.x - h * 0.06 - wide, y: clamp(star.y - high / 2, h * 0.04, h * 0.94 - high), width: wide, height: high }, corner, film.poster); pen.globalAlpha = 1; }
    },
    press: () => (on >= 0 ? on : undefined),
  };
};

/** One picture in three parts. Pulled, each part goes its own way until they agree on the next. */
const reels = (): Scene => {
  let places = [0, 0, 0], ends: { from: number; to: number; time: number; long: number }[] = [], on = 0;
  const parts = ({ w, h, end }: View) => { const gap = h * 0.03, wide = Math.min(w - 24 - end, h * 2.5), one = (wide - 2 * gap) / 3; return { gap, wide, one, left: 24, high: h * 0.98 }; };
  return {
    busy: () => ends.length > 0,
    step: ({ films }, _, dt) => {
      ends.forEach((end, i) => { end.time = Math.min(end.long, end.time + dt); const t = end.time / end.long, eased = 1 - (1 - t) ** 3.4; places[i] = mix(end.from, end.to, eased); });
      if (ends.length && ends.every((end) => end.time >= end.long)) { places = ends.map(({ to }) => wrap(to, films.length)); on = Math.round(places[0]!) % films.length; ends = []; } return ends.length ? -1 : on;
    },
    draw: (view) => {
      const { pen, films, corner } = view, { gap, one, left, high, wide } = parts(view);
      places.forEach((place, i) => {
        const spot = { x: left + i * (one + gap), y: (view.h - high) / 2, width: one, height: high }, speed = ends[i] && ends[i]!.time < ends[i]!.long ? (1 - ends[i]!.time / ends[i]!.long) : 0; pen.save(); cornered(pen, spot, corner * 1.2); pen.clip(); pen.fillStyle = '#111'; pen.fillRect(spot.x, spot.y, one, high);
        for (const n of [Math.floor(place), Math.floor(place) + 1]) { const film = films[wrap(n, films.length)]!, y = spot.y + (n - place) * high * (1 + gap / high) * -1; const art = speed > 0.45 ? film.soft : film.full; if (art) cover(pen, art as HTMLImageElement, left, y, wide, high); }
        const round = pen.createLinearGradient(0, spot.y, 0, spot.y + high), dark = 0.12 + 0.6 * speed; round.addColorStop(0, `rgba(0,0,0,${dark})`); round.addColorStop(0.3, 'rgba(0,0,0,0)'); round.addColorStop(0.7, 'rgba(0,0,0,0)'); round.addColorStop(1, `rgba(0,0,0,${dark})`); pen.fillStyle = round; pen.fillRect(spot.x, spot.y, one, high); pen.restore();
      });
    },
    press: (view, x) => { const { left, wide } = parts(view); if (x < left || x > left + wide || ends.length) return undefined; return on; },
    go: (view) => { if (!ends.length) spin(view); },
  };
  function spin({ films }: View) { const to = on + films.length * 2 + 1 + Math.floor(Math.random() * (films.length - 1)); ends = [0, 1, 2].map((i) => ({ from: places[i]!, to: to + i * films.length, time: 0, long: 1.5 + i * 0.75 })); }
};

export const scenes = { cinema, road, torch, scratch, train, floating, sky, reels };
export type SceneName = keyof typeof scenes;

/** Loads what it shows, once: the picture, a small blur of it for its light, and its colour. */
export function films(all: Film[], told: () => void): Loaded[] {
  return all.map((film) => {
    const one: Loaded = { ...film, tone: [120, 120, 130] }, full = new Image(), poster = new Image();
    full.onload = () => {
      one.full = full; const tiny = Object.assign(document.createElement('canvas'), { width: 16, height: 9 }), pen = tiny.getContext('2d', { willReadFrequently: true })!; pen.imageSmoothingQuality = 'high'; pen.drawImage(full, 0, 0, 16, 9);
      const { data } = pen.getImageData(0, 0, 16, 9); let sum = 0, tone = [0, 0, 0]; for (let i = 0; i < data.length; i += 4) { const light = data[i]! + data[i + 1]! + data[i + 2]! + 20; sum += light; tone = tone.map((c, k) => c + data[i + k]! * light); } one.tone = tone.map((c) => Math.min(255, (c / sum) * 1.5 + 20)) as Loaded['tone'];
      // Soft at its sides too, so its light has no edge.
      const blur = Object.assign(document.createElement('canvas'), { width: 160, height: 90 }), on = blur.getContext('2d')!; on.imageSmoothingQuality = 'high'; on.drawImage(tiny, 0, 0, 160, 90); on.globalCompositeOperation = 'destination-in'; on.setTransform(1, 0, 0, 90 / 160, 0, 0); const edge = on.createRadialGradient(80, 80, 0, 80, 80, 80); for (let i = 0; i <= 8; i++) edge.addColorStop(i / 8, `rgba(0,0,0,${soft(1 - i / 8)})`); on.fillStyle = edge; on.fillRect(0, 0, 160, 160); one.soft = blur; told();
    };
    poster.onload = () => { one.poster = poster; told(); }; full.src = film.wide; poster.src = film.tall; return one;
  });
}
