// Works the hub like a person would and times every frame. Runs with ?speed in the address.
const speed = { wait: false, capture: [] as number[], submit: [] as number[], drawn: [] as number[] };
Object.assign(globalThis, { speed });

const rest = (ms: number) => new Promise((done) => setTimeout(done, ms));
const frame = () => new Promise<number>(requestAnimationFrame);
const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / (list.length || 1);
const round = (value: number) => Math.round(value * 10) / 10;

async function phase(name: string, ms: number, act: (progress: number) => void) {
  speed.capture = []; speed.submit = []; speed.drawn = [];
  const gaps: number[] = [];
  let last = await frame();
  const start = last;
  while (last - start < ms) {
    act((last - start) / ms);
    const now = await frame();
    gaps.push(now - last);
    last = now;
  }
  gaps.sort((a, b) => a - b);
  return {
    name, frames: gaps.length, fps: Math.round(1000 / mean(gaps)), typical: round(gaps[gaps.length >> 1] ?? 0), worst: round(gaps.at(-1) ?? 0),
    glassFrames: speed.drawn.length, capture: round(mean(speed.capture)), submit: round(mean(speed.submit)), withCard: round(mean(speed.drawn)), worstWithCard: round(Math.max(0, ...speed.drawn)),
  };
}

const button = () => document.querySelector<HTMLElement>('[data-layer=pill] button[aria-label^="Your hub"]')!;
/** Only the click, as the review panel does it. */
const pill = () => button().click();
/** A press as a pointer makes it. Glass moves under a finger, so this is not the same work as a click. */
const press = () => {
  const { x, y, width, height } = button().getBoundingClientRect();
  const at = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: x + width / 2, clientY: y + height / 2 };
  button().dispatchEvent(new PointerEvent('pointerdown', at));
  setTimeout(() => { button().dispatchEvent(new PointerEvent('pointerup', at)); pill(); }, 80);
};
const once = (act: () => void) => { let done = false; return () => { if (!done) { done = true; act(); } }; };

export async function measure() {
  const card = document.createElement('canvas').getContext('webgl2');
  const info = card?.getExtension('WEBGL_debug_renderer_info');
  const result = { browser: navigator.userAgent, card: String(card?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : card.RENDERER)), size: [innerWidth, innerHeight, devicePixelRatio], runs: [] as unknown[] };
  await rest(4000);
  // Once as it feels, once waiting for the graphics card so its share shows.
  for (const wait of [false, true]) {
    speed.wait = wait;
    const phases = [];
    // On a high window everything fits and nothing scrolls: then this phase says 0 glass frames.
    const lists = () => [...document.querySelectorAll<HTMLElement>('aside [role="group"]')];
    const column = () => lists().find((list) => list.scrollHeight > list.clientHeight + 1) ?? lists()[0];
    const settle = async () => { scrollTo(0, 0); column().scrollTop = 0; await rest(900); };
    await settle();
    phases.push(await phase('page scrolls', 1500, (at) => scrollTo(0, at * 900)));
    await settle();
    phases.push(await phase('hub opens', 400, once(pill)));
    await rest(900);
    phases.push(await phase('hub open, still', 800, () => {}));
    phases.push(await phase('hub scrolls', 1500, (at) => { column().scrollTop = at * 400; }));
    await settle();
    phases.push(await phase('page scrolls under hub', 1500, (at) => scrollTo(0, at * 900)));
    await settle();
    phases.push(await phase('hub closes', 400, once(pill)));
    await rest(600);
    phases.push(await phase('hub opens again', 400, once(pill)));
    await rest(600); pill();
    await rest(900);
    phases.push(await phase('pill pressed, opens', 1500, once(press)));
    await rest(600);
    phases.push(await phase('pill pressed, closes', 1500, once(press)));
    await rest(600);
    result.runs.push({ waitsForCard: wait, phases });
  }
  return result;
}

if (new URLSearchParams(location.search).has('speed')) addEventListener('load', async () => {
  await fetch('/result', { method: 'POST', body: JSON.stringify(await measure()) });
  document.title = 'done';
});
