import type { Attachment } from 'svelte/attachments';
import { springClock, type Clock, type useLink } from '../materials/linked.svelte';
import { handSpeed } from '../materials/hand';
import { moves, waits } from '../tokens/hands';

/** by hand: how much of the width a hand goes for all of the way, so it needn't cross the whole page */
const REACH = 0.7;

/** On the way to another one: to which, counted from 0, and from which side it comes. 1 is the next one, from the right. */
export type Going = { to: number; way: 1 | -1 };

/** How much of the one that leaves and of the one that comes is where, for a share of the way from 0 to 1. Places are shares of the width. */
export function layered(share: number, way: 1 | -1) {
  // by hand: the same soft start and end as everywhere else that goes by a share
  const on = Math.min(1, Math.max(0, share)), left = 1 - on, ease = (from: number, to: number) => { const x = Math.min(1, Math.max(0, (on - from) / (to - from))); return x * x * (3 - 2 * x); };
  // by hand: how far the one under it goes back and dims, how much slower a picture is than its edge, and when words can be read, as in the concept Taylor picked
  return { edge: way * left, held: -way * left * 0.6, back: -way * on * 0.22, dims: 1 - 0.6 * on, shade: ease(0, 0.08), old: 1 - ease(0, 0.4), next: ease(0.1, 0.65) };
}

/**
 * Turns from one of a few to the next as layers, by itself or held by a hand anywhere on the way. It only says where things are: `draw` hears every step.
 * Held, it follows a finger, a mouse or two fingers on a trackpad, and let go it goes on to where it was going, or back.
 */
export function turning({ link, many, shown, ready, draw, begin, land, step }: {
  link: ReturnType<typeof useLink>;
  many: () => number;
  shown: () => number;
  /** Whether that one can be drawn at once. Until then a hand pulls at nothing. */
  ready: (to: number) => boolean;
  draw: (share: number, way: 1 | -1) => void;
  /** One is on its way, and isn't drawn yet. */
  begin: () => void;
  /** It is there, on this one. */
  land: (to: number) => void;
  /** Asks for the one that way, which may take a moment. */
  step: (by: number) => void;
}) {
  let going = $state.raw<Going>(), past = $state(false);
  let share = 0, queue = 0, ends = 1, far = 0, halt: (() => void) | undefined, clock: Clock | undefined, wide = 1;
  const at = (i: number) => (i + many()) % many();
  const write = () => { if (!going) return; draw(share, going.way); if (past !== share > 0.5) past = share > 0.5; };
  const stop = () => { halt?.(); halt = undefined; clock = undefined; };
  function start(way: 1 | -1) { stop(); share = 0; past = false; going = { to: at(shown() + way), way }; begin(); }
  function done(there: boolean) {
    const was = going; stop(); going = undefined; share = 0; past = false; far = 0;
    if (there && was) land(was.to);
    if (queue) { const by = Math.sign(queue); queue -= by; step(by); }
  }
  /** Lets go of it, to there or back again. */
  function run(to: 0 | 1, speed = 0) {
    stop(); ends = to;
    const mine = (clock = springClock('push')); mine.set(share); mine.to(to, document.body, speed);
    halt = link.run((dt) => {
      if (clock !== mine) return false;
      // by hand: someone who has pressed on already doesn't want to wait for this one
      const on = mine.step(dt * (queue ? 2.5 : 1)); share = on ? mine.value : to; write();
      if (!on) { halt = undefined; queueMicrotask(() => { if (clock === mine) done(!!to); }); }
      return on;
    }, { places: true });
  }
  function hand(by: number) {
    if (going && halt) return;
    far += by; if (!far) return;
    const way = far < 0 ? 1 : -1;
    // Halfway to one it can be turned round to the other.
    if (going?.way !== way) { if (!ready(at(shown() + way))) return; start(way); }
    share = Math.min(1, Math.abs(far) / (wide * REACH)); write();
  }
  function letGo(speed = 0) {
    const was = far; far = 0;
    if (!going) { if (Math.abs(was) > moves.turns) step(-Math.sign(was)); return; }
    if (halt) return;
    const on = -going.way * speed;
    // by hand: a third of the way is meant, and so is a flick
    run(on > 350 || (share > 0.33 && on > -350) ? 1 : 0, on / (wide * REACH));
  }
  return {
    get going() { return going; },
    /** Over halfway, so what is pressed belongs to the one that comes. */
    get past() { return past; },
    /** That way, by itself. On the way already, it goes there once it has arrived. */
    // by hand: two more at most, or it goes on long after the last press
    go(by: number) { if (!going) { start(by < 0 ? -1 : 1); run(1); } else if (halt && ends) queue = Math.max(-2, Math.min(2, queue + by)); },
    /** Someone is at the one that counts, so it goes to that and no further: back before halfway, on after it. */
    keeps() { queue = 0; if (going && !(halt && ends === Number(past))) run(past ? 1 : 0); },
    /** Lets it stay where it is, for when what it was on the way to is gone. */
    drop() { queue = 0; if (going) done(false); },
    write,
    /** For the piece a hand is on. */
    watch: ((node) => {
      const gone = new AbortController(), { signal } = gone, fast = handSpeed();
      let down: { x: number; y: number; id: number; drags: boolean } | undefined, quiet: ReturnType<typeof setTimeout> | undefined, rests: typeof quiet, spent = false;
      const held = () => many() > 1 && !link.still;
      node.addEventListener('pointerdown', (event) => {
        // A finger may start on a button, a mouse presses it.
        if (!held() || !event.isPrimary || event.button || (event.pointerType === 'mouse' && (event.target as Element).closest('button, a'))) return;
        down = { x: event.clientX, y: event.clientY, id: event.pointerId, drags: false };
      }, { signal });
      node.addEventListener('pointermove', (event) => {
        if (!down || event.pointerId !== down.id) return;
        if (!down.drags) {
          const x = Math.abs(event.clientX - down.x);
          if (x < moves.swipes || x < Math.abs(event.clientY - down.y)) return;
          down.drags = true; down.x = event.clientX; wide = node.clientWidth || 1; fast.letGo(); node.setPointerCapture(down.id);
        }
        fast.at(event.clientX); hand(event.clientX - down.x); down.x = event.clientX;
      }, { signal });
      for (const end of ['pointerup', 'pointercancel'] as const) node.addEventListener(end, (event) => {
        if (!down || event.pointerId !== down.id) return;
        if (down.drags) letGo(fast.letGo());
        down = undefined;
      }, { signal });
      node.addEventListener('wheel', (event) => {
        if (many() < 2 || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
        event.preventDefault(); clearTimeout(quiet); quiet = setTimeout(() => { spent = false; far = 0; }, waits.quiet);
        // What two fingers still push after they have let go doesn't count.
        if (spent || (going && halt)) { spent = true; return; }
        if (!held()) { far -= event.deltaX; if (Math.abs(far) > moves.turns) { spent = true; letGo(); } return; }
        wide = node.clientWidth || 1; hand(-event.deltaX);
        const over = () => { spent = true; letGo(); };
        // by hand: nearly half of the way, and it is clear where it goes
        clearTimeout(rests); if (going && share > 0.45) over(); else rests = setTimeout(over, waits.opens);
      }, { signal, passive: false });
      // With less movement a swipe only says that it turns.
      let from: { x: number; y: number } | undefined;
      node.addEventListener('touchstart', ({ touches: [one, two] }) => { from = two || many() < 2 || held() ? undefined : { x: one.clientX, y: one.clientY }; }, { signal, passive: true });
      node.addEventListener('touchend', ({ changedTouches: [one] }) => {
        if (!from) return;
        const x = one.clientX - from.x, y = one.clientY - from.y; from = undefined;
        if (Math.abs(x) > moves.turns && Math.abs(x) > 2 * Math.abs(y)) step(-Math.sign(x));
      }, { signal, passive: true });
      return () => { gone.abort(); clearTimeout(quiet); clearTimeout(rests); queue = 0; stop(); };
    }) as Attachment<HTMLElement>,
  };
}
