// Works the hub like a person would and times every frame. Runs with ?speed in the address.
const speed = { wait: false, capture: [] as number[], submit: [] as number[], drawn: [] as number[], weather: [] as number[] };
Object.assign(globalThis, { speed });

const rest = (ms: number) => new Promise((done) => setTimeout(done, ms));
const frame = () => new Promise<number>(requestAnimationFrame);
const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / (list.length || 1);
const round = (value: number) => Math.round(value * 10) / 10;

/** After the picture that is being made, and before the next: when the browser says what a mouse or a trackpad did. */
const between = () => new Promise<void>((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(0); });

/** `byHand`: what it does comes from a mouse. From within a frame it would reach glass that is drawn already, and be drawn twice. */
async function phase(name: string, ms: number, act: (progress: number) => void, byHand = false) {
  speed.capture = []; speed.submit = []; speed.drawn = []; speed.weather = [];
  const gaps: number[] = [];
  // `run.ts --profile` listens here.
  const watched = (globalThis as { watched?: (name: string, on: boolean) => Promise<void> }).watched;
  await watched?.(name, true);
  let last = await frame();
  const start = last;
  while (last - start < ms) {
    if (byHand) await between();
    act((last - start) / ms);
    const now = await frame();
    gaps.push(now - last);
    last = now;
  }
  await watched?.(name, false);
  const busy = [...speed.capture, ...speed.submit].reduce((sum, value) => sum + value, 0);
  gaps.sort((a, b) => a - b);
  return {
    name, frames: gaps.length, fps: Math.round(1000 / mean(gaps)), typical: round(gaps[gaps.length >> 1] ?? 0), worst: round(gaps.at(-1) ?? 0),
    glassFrames: speed.drawn.length, reads: speed.capture.length, busyShare: `${Math.round((100 * busy) / ms)}%`, capture: round(mean(speed.capture)), submit: round(mean(speed.submit)), withCard: round(mean(speed.drawn)), worstWithCard: round(Math.max(0, ...speed.drawn)),
    ...(speed.weather.length && { weather: Math.round(100 * mean(speed.weather)) / 100, worstWeather: round(Math.max(...speed.weather)) }),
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

/** A mouse that rests over the middle of something, or goes down over it. The browser says the same when things scroll away under it. */
function mouse(over: () => Element) {
  let was: Element | null = null;
  const round = (one: Element | null) => { const all: Element[] = []; for (let at = one; at; at = at.parentElement) all.push(at); return all; };
  const at = (share = 0.5) => { const { left, top, width, height } = over().getBoundingClientRect(); return { clientX: left + width / 2, clientY: top + height * share }; };
  const say = (to: Element, type: string, point: object, relatedTarget: Element | null, bubbles = true) => to.dispatchEvent(new PointerEvent(type, { bubbles, pointerId: 1, pointerType: 'mouse', isPrimary: true, relatedTarget, ...point }));
  const go = (now: Element | null, point: object) => {
    if (now !== was) {
      const before = round(was), after = round(now);
      if (was) say(was, 'pointerout', point, now);
      for (const one of before) if (!after.includes(one)) say(one, 'pointerleave', point, now, false);
      if (now) say(now, 'pointerover', point, was);
      for (const one of after.reverse()) if (!before.includes(one)) say(one, 'pointerenter', point, was, false);
      was = now;
    }
    if (now) say(now, 'pointermove', point, null);
  };
  return {
    move(share?: number) { const point = at(share); go(document.elementFromPoint(point.clientX, point.clientY), point); },
    away() { go(null, {}); },
    /** Two fingers on a trackpad, over the same spot. */
    wheel(deltaY: number) { const point = at(); document.elementFromPoint(point.clientX, point.clientY)?.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY, wheelDeltaY: -3 * deltaY, ...point } as WheelEventInit)); },
  };
}
/** Scrolls something that far, evenly, the way a trackpad does. `pointed` lets the mouse lie on what passes. */
function swipe(over: () => Element, far: number, pointed: boolean) {
  const hand = mouse(over);
  let gone = 0;
  return (at: number) => { hand.wheel(at * far - gone); gone = at * far; if (pointed) hand.move(); };
}

/** Activity, with as many items as the build was given (SPEED_ITEMS). */
async function activity() {
  const phases = [], bell = () => [...document.querySelectorAll<HTMLElement>('button')].find((one) => /^Activity/.test(one.ariaLabel ?? ''))!.click();
  const feed = () => document.querySelector('aside ol')!.closest<HTMLElement>('.column')!, size = () => ({ elements: document.querySelectorAll('*').length, glass: document.querySelectorAll('[data-coast-liquid-material]').length });
  const before = size();
  pill(); await rest(1200);
  phases.push(await phase('activity opens', 1200, once(bell)));
  await rest(3000);
  const open = size();
  phases.push(await phase('activity open, still', 4000, () => {}));
  // Up, down and up again, and never further than the list goes, or a short one would stand still.
  const end = feed().scrollTop, far = Math.min(3000, end);
  // A hand on it, or it holds on to its place.
  feed().dispatchEvent(new Event('touchstart'));
  phases.push(await phase('activity scrolls', 2000, (at) => { feed().scrollTop = end - at * far; }));
  await rest(900);
  phases.push(await phase('activity scrolls by hand', 2000, swipe(feed, far, false), true));
  await rest(900);
  phases.push(await phase('activity scrolls under the mouse', 2000, swipe(feed, -far, true), true));
  await rest(900);
  const hand = mouse(feed);
  phases.push(await phase('mouse goes over activity', 2000, (at) => hand.move(0.25 + at / 2), true));
  hand.away(); await rest(900);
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

/** The full screen player on its own page: opened, with its controls, resting, its shelf, and back. */
async function player() {
  const named = (name: string) => [...document.querySelectorAll<HTMLElement>('button')].find((one) => (one.ariaLabel ?? one.textContent?.trim()) === name && !one.closest('[inert]'))!;
  const size = () => ({ elements: document.querySelectorAll('*').length, glass: document.querySelectorAll('[data-coast-liquid-material]').length });
  const wake = () => document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
  const phases = [], before = size();
  let open = before;
  for (const [what, shelf] of [['Film', ''], ['Series', 'Episodes'], ['Music', 'Up next']] as const) {
    phases.push(await phase(`${what} opens`, 1000, once(() => named(what).click())));
    await rest(800); open = size();
    phases.push(await phase(`${what} plays, controls`, 1500, () => {}));
    if (shelf) {
      phases.push(await phase(`${what} shelf opens`, 800, once(() => named(shelf).click())));
      await rest(500); named(shelf).click(); await rest(900);
    } else {
      await rest(4500);
      phases.push(await phase('Film plays, at rest', 2000, () => {}));
      wake(); await rest(700);
    }
    phases.push(await phase(`${what} closes`, 1000, once(() => named('Back to the page').click())));
    await rest(1200);
  }
  return { phases, sizes: { before, open, closed: size() } };
}

/** Without weather, with snow and with rain, in turns, so a computer that is busy for a while does not count for one of them. */
async function weather() {
  const phases: unknown[] = [], pick = (name: string) => [...document.querySelectorAll<HTMLElement>('[role=radio]')].find((one) => one.textContent?.trim() === name)!.click();
  await rest(3000);
  for (let turn = 1; turn <= 2; turn++) for (const name of ['None', 'Snow', 'Rain']) {
    const time = async (what: string, ms: number, act: (at: number) => void) => phases.push(await phase(`${turn} ${name}: ${what}`, ms, act));
    scrollTo(0, 420); pick(name); await rest(5000);
    await time('still', 3000, () => {});
    await time('page scrolls', 2000, (at) => scrollTo(0, 420 + Math.sin(at * Math.PI) * 700));
    await rest(600);
    await time('hub opens', 1000, once(pill)); await rest(400);
    await time('hub open, still', 1500, () => {});
    await time('hub closes', 1000, once(pill)); await rest(400);
  }
  return phases;
}

export async function measure() {
  const card = document.createElement('canvas').getContext('webgl2');
  const info = card?.getExtension('WEBGL_debug_renderer_info');
  const result = { browser: navigator.userAgent, card: String(card?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : card.RENDERER)), size: [innerWidth, innerHeight, devicePixelRatio], runs: [] as unknown[] };
  if (new URLSearchParams(location.search).get('speed') === 'player') {
    await rest(2500);
    for (const wait of [false, true]) { speed.wait = wait; result.runs.push({ waitsForCard: wait, ...(await player()) }); }
    return result;
  }
  if (new URLSearchParams(location.search).get('speed') === 'weather') { result.runs.push({ waitsForCard: false, phases: await weather() }); return result; }
  // `?speed=opens`: only what opens for the first time, which a page does once. For many short runs in a row.
  if (new URLSearchParams(location.search).get('speed') === 'opens') {
    await rest(5000);
    const phases = [await phase('hub opens', 1200, once(pill))];
    await rest(1200);
    phases.push(await phase('activity opens', 1200, once(() => [...document.querySelectorAll<HTMLElement>('button')].find((one) => /^Activity/.test(one.ariaLabel ?? ''))!.click())));
    result.runs.push({ waitsForCard: false, phases });
    return result;
  }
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
    // A card someone rests on until it opens, and leaves again.
    const card = () => [...document.querySelectorAll<HTMLElement>('.picture[data-shape]')].find((one) => { const { left, top, right, bottom } = one.getBoundingClientRect(); return left > 40 && top > 60 && right < innerWidth - 80 && bottom < innerHeight; });
    scrollTo(0, 900); await rest(900);
    if (card()) {
      const one = card()!, hand = mouse(() => one);
      phases.push(await phase('card pointed at', 3500, (at) => { if (at < 0.1) hand.move(0.4 + at); }, true));
      phases.push(await phase('card left', 1500, once(() => hand.away()), true));
    }
    await settle();
    phases.push(await phase('hub opens', 400, once(pill)));
    await rest(900);
    phases.push(await phase('hub open, still', 800, () => {}));
    phases.push(await phase('hub scrolls', 1500, (at) => { column().scrollTop = at * 400; }));
    await settle();
    phases.push(await phase('hub scrolls under the mouse', 1500, swipe(column, 400, true), true));
    mouse(column).away();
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
    phases.push(await phase('page still', 3000, () => {}));
    // The slim strip the hub leaves while it is closed: a mouse that goes down it, from one to the next.
    const strip = () => document.querySelector<HTMLElement>('[data-layer=hub] [role=group]:not(aside *)')!;
    if (strip()) {
      const hand = mouse(strip);
      phases.push(await phase('mouse goes down the strip', 3000, (at) => hand.move(0.15 + at * 0.8), true));
      hand.away(); await rest(900);
    }
    const more = await activity();
    result.runs.push({ waitsForCard: wait, phases: [...phases, ...more.phases], sizes: more.sizes });
  }
  return result;
}

if (new URLSearchParams(location.search).has('speed')) addEventListener('load', async () => {
  await fetch('/result', { method: 'POST', body: JSON.stringify(await measure()) });
  document.title = 'done';
});
