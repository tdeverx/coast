import { handSpeed } from './hand';
import { useSpring } from './spring';

/** Lets a wheel rest this long before it lands, in ms. A new turn of it counts from then too. */
const RESTS = 120;

/**
 * A row of places a hand turns to: dragged, flicked, or with the wheel of a mouse. Let go, it always lands on one, on carry.
 * `write` puts it on the page, `lands` hears on which one, as soon as it is on its way there. Call it while the piece is being made.
 */
export function useTurning({ start, count, round = () => false, along = () => 'x', size, on = () => true, steps = () => false, write, lands }: {
  start: number;
  count: () => number;
  /** After the last comes the first. */
  round?: () => boolean;
  along?: () => 'x' | 'y';
  /** From one place to the next, in px. */
  size: () => number;
  on?: () => boolean;
  /** One turn of the wheel is one place, for places as large as the screen. */
  steps?: () => boolean;
  write: () => void;
  lands: (place: number) => void;
}) {
  const turn = useSpring('carry', start, write), hand = handSpeed();
  /** Where it is going, so a second press counts from there and not from halfway. */
  let aim = start, held: { id: number; at: number; from: number; moved: boolean } | undefined, dragged = false, last = 0, rests: ReturnType<typeof setTimeout> | undefined;
  const spot = (event: PointerEvent) => (along() === 'x' ? event.clientX : event.clientY);
  const most = () => count() - 1;
  /** Past the end it goes along, but less and less willing. */
  const near = (at: number) => (round() ? at : at < 0 ? at / 3 : at > most() ? most() + (at - most()) / 3 : at);
  const go = (to: number) => { aim = to; if (turn.value !== to) turn.to(to); };
  /** How many places from where it is, the short way round. */
  const away = (place: number) => { const far = place - turn.value; return round() ? far - count() * Math.round(far / count()) : far; };
  function settle(at: number) {
    const stop = round() ? Math.round(at) : Math.min(most(), Math.max(0, Math.round(at)));
    lands(((stop % count()) + count()) % count());
    go(stop);
  }
  $effect(() => () => { clearTimeout(rests); turn.stop(); });
  return {
    get value() { return turn.value; },
    away, settle,
    to: (place: number) => go(Math.round(turn.value + away(place))),
    by: (places: number) => settle(aim + places),
    /** What was dragged was not pressed. Asked once. */
    get dragged() { const was = dragged; dragged = false; return was; },
    down(event: PointerEvent) {
      dragged = false;
      if (!on() || event.button || !event.isPrimary) return;
      held = { id: event.pointerId, at: spot(event), from: turn.value, moved: false };
      hand.letGo();
    },
    move(event: PointerEvent) {
      if (held?.id !== event.pointerId) return;
      const by = spot(event) - held.at;
      if (!held.moved && Math.abs(by) < 5) return;
      if (!held.moved) (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      held.moved = dragged = true;
      hand.at(spot(event), event.timeStamp);
      turn.at(near(held.from - by / size()));
    },
    up(event: PointerEvent) {
      if (held?.id !== event.pointerId) return;
      const { moved, from } = held;
      held = undefined;
      // A flick goes as far as it would have in the next fifth of a second.
      if (!moved) return;
      const to = turn.value - hand.speed(event.timeStamp) / 5 / size(), by = to - from;
      // Nobody drags half a screen, so a page goes on well before that, and never more than one.
      settle(steps() ? Math.round(from) + (Math.abs(by) > 0.15 ? Math.sign(by) : 0) : to);
    },
    wheel(event: WheelEvent) {
      if (!on() || !event.deltaY) return;
      event.preventDefault();
      const again = event.timeStamp - last > RESTS;
      last = event.timeStamp;
      if (steps()) { if (again) settle(aim + Math.sign(event.deltaY)); return; }
      turn.at(near(turn.value + event.deltaY / size()));
      clearTimeout(rests);
      rests = setTimeout(() => settle(turn.value), RESTS);
    },
  };
}
