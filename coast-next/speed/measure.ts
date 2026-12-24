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
  const busy = [...speed.capture, ...speed.submit].reduce((sum, value) => sum + value, 0);
  gaps.sort((a, b) => a - b);
  return {
    name, frames: gaps.length, fps: Math.round(1000 / mean(gaps)), typical: round(gaps[gaps.length >> 1] ?? 0), worst: round(gaps.at(-1) ?? 0),
    glassFrames: speed.drawn.length, reads: speed.capture.length, busyShare: `${Math.round((100 * busy) / ms)}%`, capture: round(mean(speed.capture)), submit: round(mean(speed.submit)), withCard: round(mean(speed.drawn)), worstWithCard: round(Math.max(0, ...speed.drawn)),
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

/** Activity, with as many items as the build was given (SPEED_ITEMS). */
async function activity() {
  const phases = [], bell = () => [...document.querySelectorAll<HTMLElement>('button')].find((one) => /^Activity/.test(one.ariaLabel ?? ''))!.click();
  const feed = () => document.querySelector('ol')!.closest<HTMLElement>('.column')!, size = () => ({ elements: document.querySelectorAll('*').length, glass: document.querySelectorAll('[data-coast-liquid-material]').length });
  const before = size();
  pill(); await rest(1200);
  phases.push(await phase('activity opens', 1200, once(bell)));
  await rest(3000);
  const open = size();
  phases.push(await phase('activity open, still', 4000, () => {}));
  const end = feed().scrollTop;
  // A hand on it, or it holds on to its place.
  feed().dispatchEvent(new Event('touchstart'));
  phases.push(await phase('activity scrolls', 2000, (at) => { feed().scrollTop = end - at * 3000; }));
  await rest(900);
  phases.push(await phase('hub closes on activity', 1200, once(pill)));
  await rest(1500);
  phases.push(await phase('hub closed on activity, still', 4000, () => {}));
  const closed = size();
  phases.push(await phase('page scrolls, activity closed', 1500, (at) => scrollTo(0, at * 900)));
  scrollTo(0, 0); await rest(600);
  phases.push(await phase('hub opens on activity', 1200, once(pill)));
  await rest(600); bell(); await rest(900); pill(); await rest(900);
  return { phases, sizes: { before, open, closed } };
}

export async function measure() {
  const card = document.createElement('canvas').getContext('webgl2');
  const info = card?.getExtension('WEBGL_debug_renderer_info');
  const result = { browser: navigator.userAgent, card: String(card?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : card.RENDERER)), size: [innerWidth, innerHeight, devicePixelRatio], runs: [] as unknown[] };
  // Someone who scrolls right away, while the glass still gets its shaders ready and the first trailer starts.
  const early = await phase('first seconds', 8000, (at) => scrollTo(0, (1 - Math.cos(at * Math.PI * 6)) * 200));
  // `?speed=activity` leaves out all but that.
  if (new URLSearchParams(location.search).get('speed') === 'activity') { result.runs.push({ waitsForCard: false, ...(await activity()) }); return result; }
  // Once as it feels, once waiting for the graphics card so its share shows.
  for (const wait of [false, true]) {
    speed.wait = wait;
    const phases = wait ? [] : [early];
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
    const more = await activity();
    result.runs.push({ waitsForCard: wait, phases: [...phases, ...more.phases], sizes: more.sizes });
  }
  return result;
}

if (new URLSearchParams(location.search).has('speed')) addEventListener('load', async () => {
  await fetch('/result', { method: 'POST', body: JSON.stringify(await measure()) });
  document.title = 'done';
});
