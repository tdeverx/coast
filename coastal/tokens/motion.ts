/**
 * The three movements Taylor locked in, as springs. `tokens.css` holds the same three written out for CSS
 * (`--motion-push` and so on), and a test keeps the two alike.
 * response: how long it takes, in seconds. bounce: 0 settles, more overshoots.
 * travel: how far something arriving comes from, in px. step: the wait between one row and the next, in ms.
 */
export const motions = {
  /** Everything around you changed, so it comes into focus in place. */
  refocus: { response: 0.6, bounce: 0, travel: 12, step: 90 },
  /** One thing slides in over another. The hub opens with it. */
  push: { response: 0.52, bounce: 0.12, travel: 16, step: 44 },
  /** What you pressed comes along. */
  carry: { response: 0.5, bounce: 0.22, travel: 18, step: 30 },
} as const;
export type MotionName = keyof typeof motions;

/** A spring as a time and a curve, for a Svelte transition or a CSS one. */
export function spring({ response, bounce }: { response: number; bounce: number }) {
  const damping = 1 - bounce, speed = 2 * Math.PI / response;
  const seconds = Math.log(400) / (damping * speed);
  const swing = speed * Math.sqrt(Math.max(1e-6, 1 - damping * damping));
  const ease = (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const at = t * seconds;
    return 1 - Math.exp(-damping * speed * at) * (Math.cos(swing * at) + damping * speed / swing * Math.sin(swing * at));
  };
  const duration = Math.round(seconds * 1000);
  return { duration, ease, css: `${duration}ms linear(${Array.from({ length: 41 }, (_, i) => Number(ease(i / 40).toFixed(4))).join(', ')})` };
}
