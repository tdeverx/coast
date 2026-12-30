import { FAR, NEAR, type Matter, type Settings } from '../engine/matter';
import { between } from '../engine/noise';

export const usual: Settings = { falls: 60, builds: 60, speed: 10, strength: 20, stirs: 50, brushes: 50 };

/** Snow: mostly grains, some crystals and now and then a large one. */
export const snow: Matter = {
  many: 900, far: 0.44, near: 0.045,
  size(depth, chance) {
    if (depth < FAR) return 0.8 + 2.6 * depth;
    if (depth >= NEAR) return between(5, 9, chance) + 60 * (depth - NEAR);
    return (chance() < 0.4 ? 2.3 + 5.7 * chance() ** 2.6 : between(0.8, 1.9, chance)) * (0.75 + 0.45 * depth);
  },
  holds: (r) => 6 + 4.5 * Math.min(r, 6),
  // A large crystal is mostly air: it does not come down faster for its size.
  falls: ({ loose, depth, r }) => (loose ? 62 + 18 * r : (26 + 66 * depth) * (depth > NEAR ? 1.5 : 1)),
  swings: 14, light: 1.7,
  lies: { tallest: 46, steep: 0.75, spreads: 10.8, rounds: 1, melts: [0.05, 0.9], dust: 1, loose: (chance) => between(0.7, 2, chance) },
};
