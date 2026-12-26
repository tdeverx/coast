// Measures by itself: 8 s standing still with the trailer, 8 s scrolling. Nothing leaves the browser.
declare const WHICH: string;
let held: number[] = [], pictures = 0, picture = false;
const ask = requestAnimationFrame.bind(globalThis);
globalThis.requestAnimationFrame = (act) => ask((at) => { const from = performance.now(); try { act(at); } finally { const now = performance.now(); if (held.length) held[held.length - 1]! += now - from; } });
Object.defineProperty(globalThis, 'speedPicture', { value: () => { pictures += 1; picture = true; } });
const rest = (ms: number) => new Promise((done) => setTimeout(done, ms));
async function time(ms: number, act: (at: number) => void) {
  held = []; pictures = 0; const gaps: number[] = [], waits: number[] = [];
  let last = await new Promise<number>(ask); const start = last; let shown = last;
  while (last - start < ms) {
    held.push(0); picture = false; act((last - start) / ms);
    const now = await new Promise<number>(ask); gaps.push(now - last); last = now;
    if (picture) { waits.push(now - shown); shown = now; }
  }
  const middle = (list: number[]) => list.toSorted((a, b) => a - b)[list.length >> 1] ?? 0;
  const busy = held.reduce((sum, value) => sum + value, 0); held = [];
  return { fps: Math.round(gaps.length / (ms / 1000)), glass: Math.round(pictures / (ms / 10000)) / 10, busy: Math.round(busy / ms * 100), each: Math.round(busy / Math.max(1, pictures) * 10) / 10, longest: Math.round(Math.max(...gaps)), wait: Math.round(middle(waits)) };
}
const box = document.createElement('div');
box.setAttribute('data-lg-ignore', '');
box.style.cssText = 'position:fixed;left:50%;bottom:20px;translate:-50% 0;z-index:2147483647;background:#000;color:#fff;font:600 15px/1.4 system-ui;padding:12px 18px;border-radius:14px;border:1px solid #444;text-align:center';
const say = (text: string, link = false) => { box.textContent = text; if (link) { const back = document.createElement('a'); back.href = '../index.html'; back.textContent = 'See the results'; back.style.cssText = 'color:#7cf;display:block;margin-top:4px'; box.append(back); } };
addEventListener('load', async () => {
  document.body.append(box);
  for (let left = 8; left; left--) { say(`Getting ready, ${left} s. Please leave the mouse alone.`); await rest(1000); }
  say('Measuring with the trailer playing'); const still = await time(8000, () => {});
  say('Measuring while it scrolls'); const scroll = await time(8000, (at) => scrollTo(0, (1 - Math.cos(at * Math.PI * 6)) * 400));
  scrollTo(0, 0);
  const result = { still, scroll, size: [innerWidth, innerHeight, devicePixelRatio], browser: navigator.userAgent };
  try { localStorage.setItem('coast-glass-' + WHICH, JSON.stringify(result)); } catch { /* shown below */ }
  say(`Glass ${still.glass} times a second standing still, ${scroll.glass} scrolling. The page was busy ${still.busy}% and ${scroll.busy}%.`, true);
  (globalThis as any).done = result;
});
