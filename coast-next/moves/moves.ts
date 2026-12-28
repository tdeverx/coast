// How each way moves, on the three springs of the kit. Each gets the page that goes and the one that comes, both in their place, and says what has to be drawn.
import { outOfFocus, springClock, type Clock, type Link } from '../../coastal/materials/linked.svelte';
import { motions, type MotionName } from '../../coastal/tokens/motion';
import type { Went } from '../core/core.svelte';
import type { WayId } from './ways';

/** What was pressed to get somewhere: its picture, if it had one, and where that was. */
export type Pressed = { x: number; y: number; picture?: HTMLImageElement; src?: string; box?: DOMRect };
export type Turn = {
  way: WayId; went: Went | 'play';
  from: HTMLElement; to: HTMLElement;
  /** Which way the switch went. */
  heads: number;
  /** The side the page came in from that back takes away, if not from the foot. */
  came?: 'left' | 'right';
  /** What was pressed to get to the deeper of the two, also on the way back. */
  pressed?: Pressed;
  /** Pictures on their way stand in here, over both. */
  over: HTMLElement;
  /** Someone asked for less movement. */
  calm: boolean;
};
type Track = { on: MotionName; wait?: number; draw: (share: number) => void };
const clamp = (share: number) => Math.min(1, Math.max(0, share));
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** What can be out of focus in something: never glass, only what stands in it or beside it. */
const GLASS = '[data-coast-liquid-material]';
function soft(node: HTMLElement): HTMLElement[] {
  if (node.matches('canvas, [data-lg-ignore]')) return [];
  if (!node.matches(GLASS) && !node.querySelector(GLASS)) return [node];
  return [...node.children].flatMap((part) => (part instanceof HTMLElement ? soft(part) : []));
}
const inSight = (node: Element) => { const { top, bottom, left, right, width, height } = node.getBoundingClientRect(); return width > 0 && height > 0 && bottom > 0 && top < innerHeight && right > 0 && left < innerWidth; };
const headOf = (page: HTMLElement) => { const head = page.querySelector<HTMLElement>('main > header'); return head && inSight(head) ? head : undefined; };
/** The rows in sight. A page that is one grid has each line of it as a row. */
function rowsOf(page: HTMLElement): HTMLElement[][] {
  const parts = [...page.querySelectorAll<HTMLElement>('main > .sections > *')].filter(inSight);
  if (parts.length > 1) return parts.map((part) => [part]);
  const cards = picturesOf(page).map(({ card }) => card);
  if (cards.length < 6) return parts.map((part) => [part]);
  const lines = new Map<number, HTMLElement[]>();
  for (const card of cards) { const at = Math.round(card.getBoundingClientRect().top / 24); lines.set(at, [...(lines.get(at) ?? []), card]); }
  return [...lines].sort(([a], [b]) => a - b).map(([, line]) => line);
}
/** The pictures in sight, the way they are read, each with the card it stands on. */
function picturesOf(page: HTMLElement) {
  const found: { image: HTMLImageElement; card: HTMLElement; box: DOMRect }[] = [];
  for (const image of page.querySelectorAll('img')) {
    if (image.closest('main > header') || !inSight(image)) continue;
    const box = image.getBoundingClientRect();
    if (box.width < 90 || box.height < 90) continue;
    const card = image.closest<HTMLElement>('[role="group"] > *, .list > *, article, li') ?? image.parentElement!;
    found.push({ image, card: card.contains(image) && card.querySelectorAll('img').length < 4 ? card : image.parentElement!, box });
  }
  return found.sort((a, b) => (Math.abs(a.box.top - b.box.top) > 40 ? a.box.top - b.box.top : a.box.left - b.box.left));
}
/** The large picture a page begins with. */
export function topOf(page: HTMLElement) {
  const all = [...page.querySelectorAll<HTMLImageElement>('main > header img, .picture img')].map((image) => ({ image, box: image.getBoundingClientRect() })).filter(({ box }) => box.width > 180 && box.bottom > 0);
  return all.sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height)[0];
}

/** Draws the turn until it is done, then takes back all it wrote. Gives back how to be done at once. */
export function turn(link: Link, one: Turn, pace: (dt: number) => number, done: () => void) {
  const { from, to, over, went, pressed, heads } = one, back = went === 'back', side = went === 'side';
  const W = innerWidth, H = innerHeight, wrote = new Map<HTMLElement, Set<string>>(), made: HTMLElement[] = [], tracks: Track[] = [];
  // Glass on the one never shows the glass of the other.
  from.dataset.lgSheet = 'from'; to.dataset.lgSheet = 'to';
  const put = (node: HTMLElement, name: string, value: string) => { if (!wrote.has(node)) wrote.set(node, new Set()); wrote.get(node)!.add(name); node.style.setProperty(name, value); };
  const run = (on: MotionName, draw: Track['draw'], wait = 0) => { tracks.push({ on, draw, wait: wait / 1000 }); draw(0); };
  const inks = new Map<HTMLElement, HTMLElement[]>();
  /** As much there as it is in focus. */
  const sharp = (node: HTMLElement, share: number) => { put(node, 'opacity', clamp(share).toFixed(4)); if (!inks.has(node)) inks.set(node, soft(node)); for (const part of inks.get(node)!) put(part, 'filter', outOfFocus(clamp(share))); };
  const seen = (node: HTMLElement, share: number) => put(node, 'opacity', clamp(share).toFixed(4));
  const shift = (node: HTMLElement, x: number, y: number) => put(node, 'translate', `${x.toFixed(2)}px ${y.toFixed(2)}px`);
  /** The two never show through each other. */
  const solid = (node: HTMLElement) => put(node, 'background', 'var(--canvas)');
  const above = (node: HTMLElement) => put(node, 'z-index', '1');
  /** Where a page begins, seen from the screen: one that is scrolled begins above it. */
  const tops = new Map([from, to].map((node) => [node, node.getBoundingClientRect().top]));
  const pin = (node: HTMLElement, x: number, y: number) => put(node, 'transform-origin', `${x.toFixed(1)}px ${(y - tops.get(node)!).toFixed(1)}px`);
  const corner = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--radius')) || 24;

  const focus = () => { run('refocus', (t) => { sharp(from, 1 - t); sharp(to, t); }); };

  /** One picture that goes from one box to another, and turns from the one into the other. */
  function flies(a: { image: HTMLImageElement; box: DOMRect; round: number }, b: { image: HTMLImageElement; box: DOMRect; round: number }, on: MotionName, { wait = 0, leaves = false } = {}) {
    const box = document.createElement('div'), first = a.image.cloneNode() as HTMLImageElement, last = b.image.cloneNode() as HTMLImageElement;
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;top:0;left:0;overflow:clip;pointer-events:none';
    for (const image of [first, last]) { image.removeAttribute('class'); image.removeAttribute('loading'); image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover'; image.style.objectPosition = getComputedStyle(image === first ? a.image : b.image).objectPosition; box.append(image); }
    over.append(box); made.push(box);
    const base = over.getBoundingClientRect(), same = first.src === last.src;
    run(on, (t) => {
      const s = box.style;
      s.width = `${mix(a.box.width, b.box.width, t).toFixed(2)}px`; s.height = `${mix(a.box.height, b.box.height, t).toFixed(2)}px`;
      s.translate = `${(mix(a.box.x, b.box.x, t) - base.x).toFixed(2)}px ${(mix(a.box.y, b.box.y, t) - base.y).toFixed(2)}px`;
      s.borderRadius = `${Math.max(0, mix(a.round, b.round, t)).toFixed(1)}px`;
      last.style.opacity = same ? '1' : clamp(t * 2 - 0.3).toFixed(4);
      // Into a large one it makes way for the words that lie on that.
      if (leaves) s.opacity = clamp((1 - t) * 4).toFixed(4);
    }, wait);
  }
  const roundOf = (image: HTMLElement) => { for (let at: HTMLElement | null = image, i = 0; at && i < 5; at = at.parentElement, i++) { const round = parseFloat(getComputedStyle(at).borderTopLeftRadius); if (round) return Math.min(round, image.offsetWidth / 2); } return 0; };
  /** The small picture on the page someone goes back to: the one they pressed, or the same one made anew. */
  const smallOn = (page: HTMLElement) => {
    const own = pressed?.picture, image = own?.isConnected && page.contains(own) ? own : [...page.querySelectorAll('img')].find(({ src }) => src === pressed?.src);
    return image && inSight(image) ? { image, box: image.getBoundingClientRect() } : undefined;
  };
  const hide = (image: HTMLElement) => put(image, 'visibility', 'hidden');

  /** The picture that was pressed becomes the top of the next page, and back. Says whether there was one. */
  function grow() {
    if (side || went === 'jump') return false;
    if (back) {
      const large = topOf(from), small = smallOn(to);
      if (!large || !small) return false;
      hide(small.image);
      flies({ ...large, round: 0 }, { ...small, round: roundOf(small.image) }, 'push');
      run('push', (t) => { seen(from, 1 - t * 2.5); sharp(to, t); });
      return true;
    }
    const large = topOf(to), image = pressed?.picture;
    if (!large || !image || !pressed.box) return false;
    if (image.isConnected && from.contains(image)) hide(image);
    flies({ image, box: pressed.box, round: roundOf(image) }, { ...large, round: 0 }, 'push', { leaves: true });
    // What is on the picture waits until that has come most of the way.
    run('push', (t) => { sharp(from, 1 - t * 1.6); seen(to, t * 2 - 1); });
    rowsOf(to).forEach((row, i) => run('refocus', (t) => { for (const part of row) shift(part, 0, (1 - t) * motions.refocus.travel * 4); }, i * motions.refocus.step));
    return true;
  }

  /** Row after row goes the way the switch went, and the next ones come after them. */
  function hands() {
    const far = W * motions.push.over, go = (page: HTMLElement, comes: boolean) => {
      const head = headOf(page), rows = [...(head ? [[head]] : []), ...rowsOf(page)];
      rows.forEach((row, i) => run('push', (t) => { for (const part of row) shift(part, heads * far * (comes ? 1 - t : -t), 0); }, i * motions.push.step));
    };
    go(from, false); go(to, true);
    run('push', (t) => { seen(from, (1 - t) * 3); seen(to, t * 3); });
  }

  /** A line of points round a shape, as the page and the glass both can cut it. `points` are places on the screen. */
  const cut = (node: HTMLElement, points: [number, number][]) => put(node, 'clip-path', `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${(y - tops.get(node)!).toFixed(1)}px`).join(',')})`);

  const does: Record<WayId, () => void> = {
    focus,
    beside() {
      const { over: past, under } = motions.push;
      if (side) return run('push', (t) => { shift(from, -heads * W * past * t, 0); shift(to, heads * W * past * (1 - t), 0); });
      if (went === 'jump') return focus();
      const [deep, near] = back ? [from, to] : [to, from];
      above(deep); solid(deep);
      run('push', (t) => { const away = back ? t : 1 - t; shift(deep, W * past * away, 0); shift(near, -W * under * (1 - away), 0); seen(near, 0.25 + 0.75 * away); });
    },
    closer() {
      const { x, y } = pressed ?? { x: W / 2, y: H / 2 };
      if (side) return run('push', (t) => { const far = motions.push.travel * 6; shift(from, -heads * far * t, 0); shift(to, heads * far * (1 - t), 0); sharp(from, 1 - t * 1.5); sharp(to, t); });
      const out = back || went === 'jump';
      for (const page of [from, to]) pin(page, mix(W / 2, x, 0.6), mix(H / 2, y, 0.6));
      above(out ? from : to);
      run('refocus', (t) => { put(from, 'scale', (out ? 1 - 0.14 * t : 1 + 0.5 * t).toFixed(4)); put(to, 'scale', (out ? 1.4 - 0.4 * t : 0.86 + 0.14 * t).toFixed(4)); sharp(from, 1 - t * 1.4); sharp(to, t); });
    },
    layers() {
      const [top, under] = back ? [from, to] : [to, from];
      const aside = side ? heads : back && one.came ? (one.came === 'right' ? 1 : -1) : 0;
      above(top); solid(top); pin(under, W / 2, 0); put(top, 'overflow', 'clip');
      run('push', (t) => {
        const away = back ? t : 1 - t;
        if (aside) shift(top, aside * W * away, 0); else shift(top, 0, H * away);
        put(top, 'border-radius', `${(corner * clamp(away * 8)).toFixed(1)}px`);
        put(under, 'scale', (1 - 0.07 * (1 - away)).toFixed(4)); seen(under, 0.3 + 0.7 * away);
      });
    },
    grow() { if (!grow()) focus(); },
    deal() {
      const a = picturesOf(from), b = picturesOf(to), first = pressed && (back ? topOf(from) : topOf(to)), small = back ? smallOn(to) : undefined;
      const pairs: [typeof a[number] | { image: HTMLImageElement; box: DOMRect }, typeof a[number] | { image: HTMLImageElement; box: DOMRect }][] = [];
      let large = -1;
      if (first && back && small) { large = 0; pairs.push([first, small]); } else if (first && !back && pressed.picture && pressed.box) { large = 0; pairs.push([{ image: pressed.picture, box: pressed.box }, first]); }
      const left = a.filter(({ image }) => image !== pressed?.picture && image !== first?.image), right = b.filter(({ image }) => image !== small?.image && image !== first?.image);
      // by hand: more than this many at once is only noise
      for (let i = 0; i < Math.min(left.length, right.length, 24); i++) pairs.push([left[i]!, right[i]!]);
      if (!pairs.length) return focus();
      for (const [a, b] of pairs) if (from.contains(a.image)) hide(a.image);
      pairs.forEach(([a, b], i) => {
        if (i !== large || back) hide(b.image);
        flies({ ...a, round: i === large && back ? 0 : roundOf(a.image) }, { ...b, round: i === large && !back ? 0 : roundOf(b.image) }, 'push', { wait: i === large ? 0 : Math.min(i, 12) * motions.carry.step / 2, leaves: i === large && !back });
      });
      run('push', (t) => { sharp(from, 1 - t * 2.5); sharp(to, t * 2 - 1); });
    },
    part() {
      if (side) return hands();
      const page = back ? to : from, head = headOf(page), rows = [...(head ? [[head]] : []), ...rowsOf(page)], y = pressed?.y ?? H / 2;
      // What is above the press goes up, the rest goes down, each as far as it takes to be out of sight.
      const boxes = rows.map((row) => { const all = row.map((part) => part.getBoundingClientRect()); return { top: Math.min(...all.map(({ top }) => top)), bottom: Math.max(...all.map(({ bottom }) => bottom)) }; });
      const line = boxes.findLastIndex(({ top }) => top <= y), up = Math.max(0, ...boxes.slice(0, line + 1).map(({ bottom }) => bottom)), down = Math.max(0, ...boxes.slice(line + 1).map(({ top }) => H - top));
      above(page); solid(back ? from : to);
      for (const node of page.querySelectorAll<HTMLElement>('main')) put(node, 'background', 'none');
      run('push', (t) => {
        const away = back ? 1 - t : t;
        rows.forEach((row, i) => { for (const part of row) { shift(part, 0, (i <= line ? -up : down) * away); } });
        // Only what holds still is behind it.
        sharp(back ? from : to, mix(0, 1, away * 1.2));
        if (away > 0.98) seen(page, 0); else seen(page, 1);
      });
    },
    stays() {
      const heads = [headOf(from), headOf(to)], split = (head?: HTMLElement) => ({ scene: head?.querySelector<HTMLElement>('.scene') ?? undefined, on: head?.querySelector<HTMLElement>('.on') ?? undefined });
      const [a, b] = heads.map(split) as [ReturnType<typeof split>, ReturnType<typeof split>];
      if (went === 'play' || !from.querySelector('main') || !to.querySelector('main')) return run('refocus', (t) => { seen(from, 1 - t); seen(to, t); });
      above(to);
      // The one below stays whole until the next lies over it, so it never gets dark in between.
      if (b.scene) run('refocus', (t) => { seen(b.scene!, t); if (a.scene) seen(a.scene, a.scene && t > 0.98 ? 0 : 1); }); else if (a.scene) run('refocus', (t) => seen(a.scene!, 1 - t));
      if (a.on) run('push', (t) => sharp(a.on!, 1 - t * 1.8));
      if (b.on) run('refocus', (t) => sharp(b.on!, t), motions.refocus.step);
      for (const [i, row] of rowsOf(from).entries()) run('push', (t) => { for (const part of row) sharp(part, 1 - t * 1.8); }, i * motions.push.step / 2);
      for (const [i, row] of rowsOf(to).entries()) run('refocus', (t) => { for (const part of row) { sharp(part, t); shift(part, 0, (1 - t) * motions.refocus.travel * 3); } }, (i + 1.5) * motions.refocus.step);
    },
    drop() {
      const { x, y } = pressed ?? { x: W / 2, y: H / 2 }, deep = back ? from : to, whole = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([a, b]) => Math.hypot(a! - x, b! - y))) * 1.02;
      above(deep); solid(deep);
      run('refocus', (t) => { const r = whole * Math.pow(clamp(back ? 1 - t : t), 1.4); cut(deep, Array.from({ length: 60 }, (_, i) => { const at = (i / 60) * 2 * Math.PI; return [x + r * Math.cos(at) / Math.cos(Math.PI / 60), y + r * Math.sin(at) / Math.cos(Math.PI / 60)]; })); });
    },
    tide() {
      const deep = back ? from : to, other = back ? to : from, n = 28;
      above(deep); solid(deep);
      run('refocus', (t) => {
        const much = clamp(back ? 1 - t : t), high = 46 * Math.sin(Math.PI * much), edge = (at: number) => high * (Math.sin(at * 7 + much * 5) * 0.6 + Math.sin(at * 13 - much * 8) * 0.4);
        const line = Array.from({ length: n + 1 }, (_, i) => i / n);
        if (side) { const x = heads > 0 ? W * (1 - much) : W * much, end = heads > 0 ? W + 60 : -60; cut(deep, [...line.map((at): [number, number] => [x + edge(at) + (much >= 1 ? -heads * 60 : 0), H * at]), [end, H], [end, 0]]); shift(other, -heads * 60 * much, 0); return; }
        const y = (H + 60) * (1 - much) - (much >= 1 ? 60 : 0);
        cut(deep, [...line.map((at): [number, number] => [W * at, y + edge(at)]), [W, H + 60], [0, H + 60]]);
        shift(other, 0, -60 * much);
      });
    },
    pressed() { if (side) hands(); else if (!grow()) focus(); },
  };
  if (one.calm) focus(); else does[one.way]();

  let passed = 0, over_ = false;
  const clocks = tracks.map(({ on }): Clock => { const clock = springClock(on); clock.to(1, to); return clock; });
  const end = () => {
    if (over_) return;
    over_ = true; stop();
    for (const node of made) node.remove();
    for (const [node, names] of wrote) for (const name of names) node.style.removeProperty(name);
    for (const page of [from, to]) delete page.dataset.lgSheet;
    done();
  };
  let stop = () => {};
  stop = link.run((dt) => {
    const step = pace(dt);
    passed += step;
    const on = tracks.map(({ draw, wait = 0 }, i) => { if (passed < wait) return true; const more = clocks[i]!.step(Math.min(step, passed - wait)); draw(clocks[i]!.value); return more; }).some(Boolean);
    if (!on) end();
    return on;
  });
  return end;
}
