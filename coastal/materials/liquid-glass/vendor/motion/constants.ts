/** UiUi response periods are in seconds. Distances use CSS pixels. */
export const press = { pullLimit: 32, actionLimit: 4,
  /** Coast: how much something grows under a pointer, as a share of its size and never more than a press gives it. */
  hover: 0.08,
  /** Coast: up and down the way the reference lifts its own small glass (lift.ts reads them here too): quick to rise, slower to settle. */
  raise: { response: 0.27, dampingRatio: 0.625 }, drop: { response: 0.5, dampingRatio: 0.7 } } as const;

export const lens = {
  settle: { dampingRatio: 0.85, response: 0.4 },
  follow: { dampingRatio: 0.85, response: 0.2 },
  size: { dampingRatio: 1, response: 0.25 },
  releaseDistance: 8,
  /** Coast: how tall the lifted lens is against its bar. The reference has 54 + 16 in a tab bar of 62, and the same everywhere. */
  overBar: 70 / 62,
} as const;

/** A faint pill on the segment under a hovering pointer, sliding between segments. */
export const lensHover = {
  fade: { dampingRatio: 1, response: 0.16 },
  slide: { dampingRatio: 0.9, response: 0.15 },
  /** The hover pill's opacity, as a share of the selected pill's. */
  ink: 0.48,
} as const;

/** A pill that follows the row under a pointer in lists and menus. */
export const highlight = {
  fade: { dampingRatio: 1, response: 0.28 },
  slide: { dampingRatio: 0.9, response: 0.15 },
  leadSeconds: 0.012,
  maxLead: 0.18,
} as const;

export const slider = {
  follow: { dampingRatio: 1, response: 0.4 },
  seek: { dampingRatio: 0.8, response: 0.4 },
  pullLimit: 12,
  trackSqueeze: 4 / 6,
  stretch: 0.73,
  drift: 0.77,
  projection: 0.099,
  minimumProjection: 10,
} as const;

export const thumb = {
  travel: { dampingRatio: 1, response: 0.3 },
  wellOn: { dampingRatio: 1, response: 0.68 },
  wellOff: { dampingRatio: 1, response: 0.4 },
  pullLimit: 12,
  tapSlop: 6,
  dragCommit: 25,
} as const;
