// Stands in for vendor/motion/deform.ts on this page: how clear glass gives while it travels, by its size (today) or the same for all.
import * as kit from '../../coastal/materials/liquid-glass/vendor/motion/deform';
import { take } from './take';

/** The clear glass over the kit's ordinary segment, 44 high, is this high. All of it gives on that one's spring. */
const ordinary = { width: 100, height: 49.7 };

export function createDeform(): ReturnType<typeof kit.createDeform> {
  const own = kit.createDeform(), other = kit.createDeform();
  const now = () => (take.now === 'today' ? own : other);
  // The other one always travels as the ordinary one does, and what it gives in px is handed to whatever size this is.
  let size: { width: number; height: number } = ordinary;
  const share = (value: number, was: number, is: number) => 1 + Math.max(-0.25, Math.min(0.25, ((value - 1) * was) / is));
  return {
    advance(dt, x, w, h) { size = { width: Math.max(1, w), height: Math.max(1, h) }; own.advance(dt, x, w, h); if (w > 0 && h > 0) other.advance(dt, x, ordinary.width, ordinary.height); else other.reset(); },
    reset() { own.reset(); other.reset(); },
    save() { const back = [own.save(), other.save()]; return () => { for (const one of back) one(); }; },
    get sx() { return now() === own ? own.sx : share(other.sx, ordinary.width, size.width); },
    get sy() { return now() === own ? own.sy : share(other.sy, ordinary.height, size.height); },
    get offset() { return now().offset; },
    get moving() { return own.moving || other.moving; },
  };
}
