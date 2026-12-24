import { clamp } from "../core/geometry";
import { characterOf, createGive, jelly } from "./physics";

// UiUi FlexInteraction (LiquidLens variant). The velocity filter differentiates
// successive samples of the drawn centre, including the previous frame's drift.
function softLimit(x: number, low: number, high: number) {
  const edge = clamp(x, low, high);
  const tail = (high - low) / 3;
  return tail > 0 ? edge + tail * Math.tanh((0.55 * (x - edge)) / tail) : edge;
}

export function createDeform() {
  const give = createGive({ width: 1, height: 1, drift: 0 });
  const { width, height, drift } = give.springs;
  let position: number | null = null;
  let velocity = 0;
  let acceleration = 0;
  let sampled = false;
  let elapsed = 0;

  function reset() {
    position = null;
    sampled = false;
    velocity = acceleration = elapsed = 0;
    give.rest();
  }

  function advance(dt: number, x: number, w: number, h: number) {
    if (w <= 0 || h <= 0) return reset();
    elapsed += dt;
    const drawn = x + drift.value * width.value;
    if (position === null || elapsed > 0.05 + 1e-9) {
      sampled = false;
      position = drawn;
      velocity = acceleration = elapsed = 0;
    } else if (elapsed >= 0.4 / 120) {
      const next = position + 0.3 * (drawn - position);
      const weight = sampled ? 0.3 : 1;
      const speed = velocity + weight * ((next - position) / elapsed - velocity);
      const change = (Math.abs(speed) - Math.abs(velocity)) / elapsed;
      acceleration += weight * (change - acceleration);
      velocity = speed;
      position = next;
      sampled = true;
      elapsed = 0;
    }
    give.step(dt);
    // The jelly preset at this size: what follows turns how it speeds up and slows down into how far it gives.
    const { far: movement, least: low, most: high, stiff, hold } = characterOf(jelly, w, h);
    const a = Math.abs(acceleration) < 0.001 ? 0 : acceleration / stiff;
    const maxX = Math.min(high, 1 + movement / w);
    const minY = Math.max(low, 1 - movement / h);
    const sx = softLimit(1 + a * (maxX - 1), Math.max(low, 1 - movement / w), maxX);
    const sy = softLimit(1 + a * (minY - 1), minY, Math.min(high, 1 + movement / h));
    const dx = (((1 - sx) * w) / 2) * (velocity < -0.001 ? -1 : 1);
    give.pull({ width: sx, height: sy, drift: dx }, hold);
  }

  return {
    advance,
    reset,
    save() {
      const springs = give.save();
      const before = { position, velocity, acceleration, sampled, elapsed };
      return () => {
        springs();
        ({ position, velocity, acceleration, sampled, elapsed } = before);
      };
    },
    get sx() {
      return width.value;
    },
    get sy() {
      return height.value;
    },
    get offset() {
      return drift.value * width.value;
    },
    get moving() {
      return give.moving;
    },
  };
}
