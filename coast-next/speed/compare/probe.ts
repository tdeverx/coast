// Measures by itself: standing still with the trailer, the first second of a scroll, and more scrolling. Then the next
// version's turn comes, or the results. Nothing leaves the browser.
let held: number[] = [], pictures = 0, played = 0;
const ask = requestAnimationFrame.bind(globalThis);
const timed = <T,>(act: () => T): T => { const from = performance.now(); try { return act(); } finally { if (held.length) held[held.length - 1]! += performance.now() - from; } };
let inside = false;
globalThis.requestAnimationFrame = (act) => ask((at) => timed(() => { inside = true; try { act(at); } finally { inside = false; } }));
// Waiting for the graphics card outside a frame holds the page up just the same. In a frame it is counted already.
const waits = (on: { prototype: any }, name: string) => { const real = on.prototype[name]; on.prototype[name] = function (...words: unknown[]) { return inside ? real.apply(this, words) : timed(() => real.apply(this, words)); }; };
if (globalThis.Worker) waits(Worker, 'postMessage');
waits(WebGL2RenderingContext, 'getBufferSubData');
// How long a frame takes the page from its start until it is painted, which is when a message sent in it comes in.
const after = new MessageChannel(), whole: number[] = [];
let begun = 0;
after.port1.onmessage = () => { if (held.length) whole.push(performance.now() - begun); };
Object.defineProperty(globalThis, 'speedPicture', { value: () => { pictures += 1; } });
const rest = (ms: number) => new Promise((done) => setTimeout(done, ms));
const film = () => [...document.querySelectorAll('video')].some((video) => !video.paused);
async function time(ms: number, act: (at: number) => void) {
  held = []; pictures = played = whole.length = 0; const gaps: number[] = [];
  let last = await new Promise<number>(ask); const start = last;
  while (last - start < ms) {
    held.push(0); begun = performance.now(); after.port2.postMessage(0); act(last - start); if (film()) played += 1;
    const now = await new Promise<number>(ask); gaps.push(now - last); last = now;
  }
  const busy = held.reduce((sum, value) => sum + value, 0), took = last - start; held = []; gaps.sort((a, b) => a - b); whole.sort((a, b) => a - b);
  const one = (value: number) => Math.round(value * 10) / 10;
  return { fps: one(gaps.length / took * 1000), glass: one(pictures / took * 1000), busy: Math.round(busy / took * 100), whole: one(whole[whole.length >> 1] ?? 0), each: one(busy / Math.max(1, pictures)), slow: Math.round(gaps[Math.floor(gaps.length * .95)] ?? 0), longest: Math.round(gaps.at(-1) ?? 0), film: Math.round(played / gaps.length * 100) };
}
const box = document.createElement('div');
box.setAttribute('data-lg-ignore', '');
box.style.cssText = 'position:fixed;left:50%;bottom:20px;translate:-50% 0;z-index:2147483647;background:#000;color:#fff;font:600 15px/1.4 system-ui;padding:12px 18px;border-radius:14px;border:1px solid #444;text-align:center';
const say = (text: string) => { box.textContent = text; };
/** The page with the results is one folder up, and keeps them under that folder's name. */
const kept = `coast-glass-turns ${new URL('..', location.href).pathname}`;
/** `places`: the address of each version. `short`: how much of the usual time each part gets, for many versions. */
interface Turns { left: number[]; places: string[]; all: number; runs: unknown[]; short?: number }
addEventListener('load', async () => {
  const turns = JSON.parse(localStorage.getItem(kept) ?? 'null') as Turns | null;
  const turn = turns ? `${turns.all - turns.left.length + 1} of ${turns.all}. ` : '';
  const part = turns?.short ?? 1;
  document.body.append(box);
  for (let left = Math.round(6 * part); left; left--) { say(`${turn}Getting ready, ${left} s. Please leave the mouse alone.`); await rest(1000); }
  say(`${turn}Measuring with the trailer playing`); const still = await time(4000 * part, () => {});
  // The trailer is twelve seconds long, so it has to start over to last through the scrolling. Not with `loop`: Firefox hands over fewer of its pictures then.
  for (const video of document.querySelectorAll('video')) video.currentTime = 0;
  await rest(1000);
  const move = (at: number) => scrollTo(0, (1 - Math.cos(at / 8000 * Math.PI * 6)) * 400);
  say(`${turn}Measuring while it scrolls`); const first = await time(1000, move), scroll = await time(6000 * part, (at) => move(at + 1000));
  scrollTo(0, 0);
  const run = { version: turns?.left[0] ?? 0, still, first, scroll, size: [innerWidth, innerHeight, devicePixelRatio], browser: navigator.userAgent };
  (globalThis as any).done = run;
  if (!turns) return say(`${still.fps} frames a second standing still, ${scroll.fps} scrolling.`);
  turns.runs.push(run); turns.left.shift();
  localStorage.setItem(kept, JSON.stringify(turns));
  location.replace(turns.left.length ? `../${turns.places[turns.left[0]!]}` : '../index.html');
});
