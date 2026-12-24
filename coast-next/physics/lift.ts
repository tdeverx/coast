// Stands in for vendor/motion/lift.ts on this page: small clear glass rises on its own spring (today), or on that of the segments.
import * as kit from '../../coastal/materials/liquid-glass/vendor/motion/lift';
import { take } from './take';

export function createLensLift(small: boolean): ReturnType<typeof kit.createLensLift> {
  const own = kit.createLensLift(small), other = kit.createLensLift(false), both = [own, other];
  const now = () => (take.now === 'today' ? own : other);
  return {
    press(at) { for (const one of both) one.press(at); },
    release(at) { for (const one of both) one.release(at); },
    reset(raised) { for (const one of both) one.reset(raised); },
    advance(at) { for (const one of both) one.advance(at); },
    save() { const back = both.map((one) => one.save()); return () => { for (const one of back) one(); }; },
    get raised() { return now().raised; },
    get expansion() { return now().expansion; },
    get progress() { return now().progress; },
    get moving() { return own.moving || other.moving; },
  };
}
