/**
 * The three movements Taylor locked in, as springs. `materials/linked.svelte.ts` moves things on them, in step
 * with the glass. They have no CSS name on purpose: CSS would move things on its own.
 * response: how long it takes, in seconds. bounce: 0 settles, more overshoots.
 * travel: how far something arriving comes from, in px. step: the wait between one row and the next, in ms.
 */
export const motions = {
  /** Everything around you changed, so it comes into focus in place. */
  refocus: { response: 0.6, bounce: 0, travel: 12, step: 90 },
  /** One thing slides in over another. The hub opens with it. A page comes from `over` its own width away, the one under it steps back by `under`. */
  push: { response: 0.52, bounce: 0.12, travel: 16, step: 44, over: 1.08, under: 0.3 },
  /** What you pressed comes along. */
  carry: { response: 0.5, bounce: 0.22, travel: 18, step: 30 },
} as const;
export type MotionName = keyof typeof motions;
/**
 * When a spring has arrived. The last third of its time it is too close for anyone to see, and until it says it is there, all glass is drawn again for every step.
 * A share of a `way` may stand for the whole width of the screen, so it goes on the longest. by hand: less than half a step of a colour, and than what is written down of a px
 */
const rests = { way: undefined, look: { displacement: 0.002, speed: 0.05 }, px: { displacement: 0.01, speed: 0.2 } };
/** What a spring moves: a share of a way of any length, a share of how something looks or of a few px, or the px themselves. */
export type Moves = keyof typeof rests;
/** One of them, as the spring takes it. */
export const springOf = (name: MotionName, moves: Moves = 'way') => ({ response: motions[name].response, dampingRatio: 1 - motions[name].bounce, rest: rests[moves] });
