import type { Cover } from './marks';
import type { Ledge, Weather } from './weather';
import { hangs, outline } from './weather';

type Spot = { ledge: Ledge; canvas: HTMLCanvasElement; wide: number; high: number; x: number; y: number; shown: Float32Array; wet: boolean; run: string; by: number; seen: boolean; told: number; news: boolean };
/** How often the glass takes a new look at what lies under a blur it shows. Snow gathers slowly. */
const LOOKS = 1500;

/**
 * What lies and runs on the page itself, each on a picture that stands with what it lies on. A finger scrolls the page
 * without a word to any script, and hears of it a picture later: what is drawn on the screen would trail, what stands in the page cannot.
 * The glass does the same with its own canvases, see `CanvasHost` in the engine. Like that one, it is a child, or stands just behind what cuts off its content in the page, under whatever stands on that.
 */
export function settled(weather: Weather, ink: string, ground: string) {
  const spots = new Map<HTMLElement, Spot>(), { gap, line } = weather.sizes;
  let turn = 0;
  const leave = (node: HTMLElement, { canvas }: Spot) => { canvas.width = canvas.height = 0; canvas.remove(); spots.delete(node); };
  const stand = (node: HTMLElement, ledge: Ledge) => {
    const canvas = document.createElement('canvas'), { overflowX, overflowY } = getComputedStyle(node);
    canvas.setAttribute('data-lg-ignore', ''); canvas.setAttribute('data-settled', ''); canvas.setAttribute('aria-hidden', 'true');
    canvas.className = 'coastal-settled';
    // The glass keeps its own canvas first, and would put it back there and draw again.
    const glass = node.firstElementChild;
    if (overflowX !== 'visible' || overflowY !== 'visible') node.after(canvas);
    else if (glass?.matches('[data-lg-canvas]')) glass.after(canvas); else node.prepend(canvas);
    const spot = { ledge, canvas, wide: 0, high: 0, x: 0, y: 0, shown: new Float32Array(0), wet: false, run: '', by: 1, seen: false, told: -Infinity, news: false };
    spots.set(node, spot);
    return spot;
  };

  /** One drop, drawn once and used for all of them. Upside down like in `weather-card.ts`: dark above, light below, and a glint. */
  let drop: HTMLCanvasElement | undefined;
  const bead = (density: number) => {
    const r = Math.ceil(line * 2 * density);
    if (drop?.width === 2 * r) return drop;
    drop = document.createElement('canvas'); drop.width = drop.height = 2 * r;
    const on = drop.getContext('2d')!;
    const round = (x: number, y: number, far: number, colour: string, from: number, to: number) => {
      const tint = on.createRadialGradient(x, y, 0, x, y, far);
      on.fillStyle = tint; tint.addColorStop(from, 'transparent'); tint.addColorStop(to, colour);
      return tint;
    };
    on.beginPath(); on.arc(r, r, r, 0, 2 * Math.PI); on.clip();
    on.globalAlpha = 0.22; on.fillStyle = ground; on.fillRect(0, 0, 2 * r, 2 * r);
    on.globalAlpha = 0.75; round(r, r * 0.6, r * 1.45, ink, 0.35, 1); on.fillRect(0, 0, 2 * r, 2 * r);
    const glint = on.createRadialGradient(r * 0.68, r * 0.62, 0, r * 0.68, r * 0.62, r * 0.42);
    glint.addColorStop(0.3, ink); glint.addColorStop(1, 'transparent');
    on.globalAlpha = 1; on.fillStyle = glint; on.fillRect(0, 0, 2 * r, 2 * r);
    return drop;
  };

  /** How far it reaches over the edge it lies on. */
  const over = Math.ceil(1.5 * gap);
  const draw = ({ ledge, canvas, wide, high }: Spot, density: number, strips: Cover[], by: number) => {
    const on = canvas.getContext('2d')!, { snow, box, beads, trails } = ledge, step = weather.sizes.tight * ledge.by;
    // Drawn in px of the screen, on a picture in px of its own: inside something lifted or pressed those are not the same.
    on.setTransform(density / by, 0, 0, density / by, 0, 0);
    on.clearRect(0, 0, wide * by, high * by);
    on.translate(0, over * by);
    const trail = (u: number, from: number, to: number, r: number, alpha: number) => {
      if (to - from <= 1) return;
      const tint = on.createLinearGradient(0, from, 0, to);
      tint.addColorStop(0, 'transparent'); tint.addColorStop(1, ink);
      on.globalAlpha = alpha; on.fillStyle = tint; on.fillRect(u - r * 0.75, from, r * 1.5, to - from);
    };
    for (const { u, from, to, r, left } of trails) trail(u, from, to, r, left * 0.24);
    for (const { u, v, r, speed, from } of beads) {
      if (speed) trail(u, from, v, r, 0.24);
      const tall = r * (1.12 + speed * 0.004);
      on.globalAlpha = 0.85; on.drawImage(bead(density), u - r, v - tall, 2 * r, 2 * tall);
    }

    // Snow: a shape between its top and where it hangs down to, once for every stretch of it.
    const all = Array.from(snow, (high, i) => {
      const u = Math.min(i * step, box.width), base = outline(ledge, u), hang = hangs(ledge, i);
      return { u, top: base - high, foot: base + Math.min(1.5, high) + hang, thick: high + hang, hang };
    });
    type Point = (typeof all)[number];
    const shape = (part: Point[], colour: string, alpha: number, from: (at: Point) => number, to: (at: Point) => number) => {
      on.beginPath(); on.moveTo(part[0]!.u, from(part[0]!));
      for (const at of part) on.lineTo(at.u, from(at));
      for (const at of [...part].reverse()) on.lineTo(at.u, to(at));
      on.closePath(); on.globalAlpha = alpha; on.fillStyle = colour; on.fill();
    };
    for (let i = 0; i < all.length; i++) {
      if (snow[i]! < 0.05) continue;
      const first = Math.max(0, i - 1);
      while (i < all.length && snow[i]! >= 0.05) i++;
      const part = all.slice(first, i + 1);
      // What hangs over throws a little shade on what is under it.
      for (const [deep, alpha] of [[1.5, 0.16], [3, 0.12], [4.5, 0.07]] as const) shape(part, ground, alpha, ({ foot }) => foot - 0.5, ({ foot, hang }) => foot + deep * Math.min(1, hang / 3));
      shape(part, ink, 1, ({ top }) => top, ({ foot }) => foot);
      // Lit from above, in its own shade below, and more so the more of it there is.
      for (let k = 1; k <= 6; k++) shape(part, ground, 0.055, ({ foot, thick }) => foot - (1 - k / 7) * 0.65 * thick * Math.min(1, Math.max(0, (thick - 2) / 7)), ({ foot }) => foot);
    }

    // A strip of blur down a side draws what is under it itself, without the weather. So that has run out before it gets there.
    on.globalCompositeOperation = 'destination-out';
    for (const { box: strip, to, share } of strips) {
      const from = (to === 'right' ? strip.x : strip.x + strip.width) - box.x, back = to === 'right' ? -2 * gap : 2 * gap;
      const out = on.createLinearGradient(from + back, 0, from, 0);
      out.addColorStop(0, 'transparent'); out.addColorStop(1, ground);
      on.globalAlpha = share; on.fillStyle = out;
      const start = Math.min(from + back, to === 'right' ? wide : 0), end = Math.max(from + back, to === 'right' ? wide : 0);
      if (to === 'right' ? from + back < wide : from + back > 0) on.fillRect(start, -over, end - start, high);
    }
    on.globalCompositeOperation = 'source-over';
  };

  return {
    /** Where all of it stands now, and a new picture for what looks different by now. */
    draw(found: Iterable<{ node: HTMLElement; ledge: Ledge }>, covers: Cover[], density: number) {
      turn++;
      const sides = covers.filter(({ to, shows }) => !shows && (to === 'left' || to === 'right'));
      // The blur a side stands on shows what lies on the page under it. The glass reads a picture once, when it comes to stand
      // in the page, so one under such a blur is stood there anew now and then, and is nothing to the glass anywhere else.
      const blurs = covers.filter(({ shows, share }) => shows && share > 0), clock = performance.now();
      const look = (spot: Spot) => { spot.told = clock; spot.news = false; spot.canvas.parentNode?.insertBefore(spot.canvas, spot.canvas.nextSibling); };
      const gone = new Map(spots), here = String(Math.round(weather.here * 1000) / 1000);
      const now: { spot: Spot; dx: number; dy: number; by: number }[] = [];
      for (const { node, ledge } of found) {
        const wet = ledge.beads.length > 0 || ledge.trails.length > 0;
        if (!weather.near(ledge.box) || !(spots.has(node) || wet || ledge.snow.some((high) => high >= 0.05))) continue;
        gone.delete(node);
        const spot = spots.get(node) ?? stand(node, ledge), at = spot.canvas.getBoundingClientRect();
        spot.ledge = ledge;
        // In something that is pressed or lifted, a px of its own is not one of the screen.
        const by = spot.wide && at.width && Math.abs(at.width / spot.wide - 1) > 0.001 ? at.width / spot.wide : 1;
        now.push({ spot, by, dx: (ledge.box.x - at.x) / by, dy: (ledge.box.y - over * by - at.y) / by });
      }
      for (const [node, spot] of gone) leave(node, spot);
      for (const [i, { spot, dx, dy, by }] of now.entries()) {
        const { canvas, ledge } = spot, { snow, beads, trails, box } = ledge, wet = beads.length > 0 || trails.length > 0;
        // Only standing somewhere else than what it lies on moves it: scrolled together, they stay together.
        if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) { spot.x += dx; spot.y += dy; canvas.style.left = `${spot.x}px`; canvas.style.top = `${spot.y}px`; }
        if (canvas.style.opacity !== here) canvas.style.opacity = here;
        const seen = blurs.some(({ box: { x, y, width, height } }) => box.x < x + width && box.x + box.width > x && box.y - over < y + height && box.y + box.height > y);
        if (seen !== spot.seen) { spot.seen = seen; canvas.toggleAttribute('data-lg-ignore', !seen); spot.news = true; spot.told = -Infinity; if (!seen) look(spot); }
        if (seen && spot.news && clock - spot.told > LOOKS) look(spot);
        const wide = Math.ceil(box.width / by), high = Math.ceil(over + Math.min(box.height / by, wet || spot.wet ? Infinity : over + ledge.corner));
        const other = wide !== spot.wide || high !== spot.high || canvas.width !== Math.round(wide * density);
        // Runs of rain change with every picture and are slow enough for every other one.
        const strips = sides.filter(({ box: { x, y, width, height } }) => box.x < x + width + 2 * gap && box.x + box.width > x - 2 * gap && box.y < y + height && box.y + box.height > y);
        const run = strips.map(({ box: { x, width }, share }) => `${Math.round(x - box.x)} ${Math.round(width)} ${share.toFixed(2)}`).join();
        // Under what gives it stretches along, a little with every picture.
        const gave = Math.abs(ledge.by - spot.by) * box.width > 0.25;
        if (!other && !gave && run === spot.run && !((wet || spot.wet) && (turn + i) % 2 === 0) && snow.length === spot.shown.length && !snow.some((lies, at) => Math.abs(lies - spot.shown[at]!) > 0.35 || (!lies && !!spot.shown[at]))) continue;
        if (other) {
          spot.wide = wide; spot.high = high;
          canvas.width = Math.round(wide * density); canvas.height = Math.round(high * density);
          canvas.style.width = `${wide}px`; canvas.style.height = `${high}px`;
        }
        spot.shown = snow.slice(); spot.wet = wet; spot.run = run; spot.by = ledge.by; spot.news = true;
        draw(spot, density, strips, by);
      }
    },
    stop() { for (const [node, spot] of spots) leave(node, spot); },
  };
}
