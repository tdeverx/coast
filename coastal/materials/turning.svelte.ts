import { handSpeed } from './hand';
import { useSpring } from './spring';
import { moves, throws } from '../tokens/hands';

/**
 * A row of places a hand turns to: dragged or flicked. Let go, it always lands on one, on carry.
 * `write` puts it on the page, `lands` hears on which one, as soon as it is on its way there. Call it while the piece is being made.
 */
export function useTurning({ start, count, round = () => false, size, on = () => true, write, lands }: {
  start: number;
  count: () => number;
  /** After the last comes the first. */
  round?: () => boolean;
  /** From one place to the next, in px. */
  size: () => number;
  on?: () => boolean;
  write: () => void;
  lands: (place: number) => void;
}) {
  const turn = useSpring('carry', start, write), hand = handSpeed();
  /** Where it is going, so a second press counts from there and not from halfway. */
  let aim = start, held: { id: number; at: number; from: number; moved: boolean } | undefined, dragged = false;
  const most = () => count() - 1;
  /** Past the end it goes along unwillingly. by hand: a third of the way */
  const near = (at: number) => (round() ? at : at < 0 ? at / 3 : at > most() ? most() + (at - most()) / 3 : at);
  const go = (to: number) => { aim = to; if (turn.value !== to) turn.to(to); };
  /** How many places from where it is, the short way round. */
  const away = (place: number) => { const far = place - turn.value; return round() ? far - count() * Math.round(far / count()) : far; };
  function settle(at: number) {
    const stop = round() ? Math.round(at) : Math.min(most(), Math.max(0, Math.round(at)));
    lands(((stop % count()) + count()) % count());
    go(stop);
  }
  $effect(() => turn.stop);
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
      held = { id: event.pointerId, at: event.clientX, from: turn.value, moved: false };
      hand.letGo();
    },
    move(event: PointerEvent) {
      if (held?.id !== event.pointerId) return;
      const by = event.clientX - held.at;
      if (!held.moved && Math.abs(by) < moves.drags) return;
      if (!held.moved) (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      held.moved = dragged = true;
      hand.at(event.clientX, event.timeStamp);
      turn.at(near(held.from - by / size()));
    },
    up(event: PointerEvent) {
      if (held?.id !== event.pointerId) return;
      const { moved } = held;
      held = undefined;
      if (moved) settle(turn.value - (hand.speed(event.timeStamp) * throws.free) / size());
    },
  };
}
