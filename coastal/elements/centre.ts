import type { IconName } from './Icon.svelte';

/**
 * How far an icon moves to look centred in a circle: across and down, on its own square of 24, where 1.2 is one px in a normal icon.
 * Every picture is centred by its edges, but a triangle or a head on shoulders is heavier on one side, and in a circle that shows.
 * Each icon has its own, here and nowhere else. One that is not in the list is in the middle as it is.
 * The check works out every one (`check/centre.ts`) and says what to write for an icon that is new or changed.
 */
export const centre: Partial<Record<IconName, readonly [across: number, down: number]>> = {
  user: [0, -1.2],
  friends: [0, -1.2],
  home: [0, -1.1],
  collection: [0.4, -0.6],
  play: [1.2, 0],
  party: [0, -0.9],
  antenna: [0, -0.9],
  uppercase: [0, -0.4],
  lowercase: [0, -0.9],
  heart: [0, 1.2],
  thumbsUp: [0, -1.2],
  thumbsDown: [0, 1.2],
  star: [0, -0.9],
  more: [0, -0.5],
  left: [-1, 0],
  right: [1, 0],
  laptop: [0, -0.5],
  list: [0, -0.5],
  logout: [1.2, 0],
  refresh: [0, 0.3],
  retry: [-0.5, 0.5],
  gamepad: [0, -1.2],
  download: [0, -1.2],
  upload: [0, -1.2],
  shield: [0, 0.7],
  share: [0.5, 0],
  skipBack: [0.4, 0],
  calendar: [0, -0.4],
  userCheck: [0.5, -1.2],
  headphones: [0, -0.5],
  book: [0, 0.8],
  music: [-0.7, 0],
  chat: [0.4, -0.4],
  autoplay: [1.2, 0],
  rain: [0, -0.5],
  warning: [0, -1.2],
  down: [0, 1],
  eyeOff: [0, 0.4],
  undo: [0, 1.2],
  trophy: [0, 0.9],
  translate: [0.4, -0.4],
  puzzle: [1.1, -1.1],
};
