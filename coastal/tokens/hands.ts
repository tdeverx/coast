/**
 * How long something waits and how far a hand goes before it counts. Only a script can use them, so they have no CSS name.
 * A new one needs a good reason and Taylor's yes, like every token: `the wait opens` in approved.json or proposed.json.
 */

/** In ms. */
export const waits = {
  /** A finger that lies still this long has no speed any more. */
  rests: 80,
  /** A pointer has to mean it before something opens under it. */
  opens: 120,
  /** A row that rolls has stopped, and goes on to the nearest. */
  lands: 150,
  /** A list has stopped scrolling. */
  pauses: 160,
  /** From one that comes to the next, when several come at once. */
  follows: 200,
  /** The same two fingers no longer count, and the next push is a new one. */
  quiet: 220,
  /** A pointer that left gets this long to come back before something closes. */
  leaves: 420,
  /** A finger that stays put asks for the menu. */
  holds: 500,
  /** Whoever was busy is done: typing a word, or getting to a place in a list. */
  settles: 700,
} as const;

/** How long something that goes by itself is there, in seconds. */
export const lasts = {
  /** A word that something was done. */
  brief: 2,
  /** With a way back. */
  undo: 4,
  /** A picture to look at, and the controls over a film. */
  glance: 5,
  /** Something to read. */
  read: 6,
} as const;

/** How far a hand goes, in px. */
export const moves = {
  /** Less is a press that trembles. */
  trembles: 3,
  /** Something held by a pointer comes along. */
  drags: 5,
  /** A finger moves something instead of pressing it. */
  swipes: 10,
  /** On to the next one. */
  turns: 45,
} as const;

/** For how long something that is let go of would have gone on at the speed it had, in seconds. */
export const throws = {
  /** A row that lands on one of its own. */
  row: 0.15,
  /** What stops anywhere, or goes round. */
  free: 0.2,
} as const;

/** All of them, by the name they are approved under. */
export const hands = Object.entries({ wait: waits, time: lasts, move: moves, throw: throws }).flatMap(([kind, all]) => Object.entries(all).map(([name, value]) => ({ name: `the ${kind} ${name}`, value: kind === 'wait' ? `${value}ms` : kind === 'move' ? `${value}px` : `${value}s` })));
