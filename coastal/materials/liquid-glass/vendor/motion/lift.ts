import { clamp } from "../core/geometry";
import { press } from "./constants";
import {
  createSpring,
  saveSprings,
  springSet,
  springTo,
  stepSpring,
  type Spring,
} from "../core/spring";

// UiUi LiquidLensView. Geometry can overshoot while the optical mix stays bounded.
const large = { response: 0.25, dampingRatio: 1, impulse: 0 };
// Coast: the same rise and fall as everything that lifts under a pointer.
const rise = { ...press.raise, impulse: 0.032 };
const fall = { ...press.drop, impulse: 0.016 };
const fade = { response: 0.4, dampingRatio: 1, impulse: 0 };

function retarget(s: Spring, target: number, params: typeof large) {
  const kick = (target - s.target) * ((2 * Math.PI) / params.response) ** 2 * params.impulse;
  springTo(s, target, params, s.velocity + kick);
}

export function createLensLift(small: boolean) {
  const size = createSpring();
  const material = createSpring();
  let time = 0;
  let raisedAt = 0;
  let lowerAt: number | null = null;

  function step(now: number) {
    const dt = Math.max(0, now - time) / 1000;
    stepSpring(size, dt);
    stepSpring(material, dt);
    time = Math.max(time, now);
  }

  function advance(now: number) {
    // Split a sparse frame exactly where the 220 ms hang timer fires.
    if (lowerAt !== null && now >= lowerAt) {
      step(lowerAt);
      lowerAt = null;
      retarget(size, 0, small ? fall : large);
      retarget(material, 0, fade);
    }
    step(now);
  }

  return {
    press(now: number) {
      advance(now);
      lowerAt = null;
      raisedAt = now;
      if (size.target === 1) return;
      retarget(size, 1, small ? rise : large);
      retarget(material, 1, small ? rise : large);
    },
    release(now: number) {
      if (size.target === 1) lowerAt = Math.max(now, raisedAt + 220);
      advance(now);
    },
    reset(raised: boolean) {
      lowerAt = null;
      springSet(size, Number(raised));
      springSet(material, Number(raised));
    },
    advance,
    save() {
      const springs = saveSprings([size, material]);
      const before = { time, raisedAt, lowerAt };
      return () => {
        springs();
        ({ time, raisedAt, lowerAt } = before);
      };
    },
    get raised() {
      return size.target === 1;
    },
    get expansion() {
      return size.value;
    },
    get progress() {
      return clamp(material.value, 0, 1);
    },
    get moving() {
      return lowerAt !== null || size.active || material.active;
    },
  };
}
