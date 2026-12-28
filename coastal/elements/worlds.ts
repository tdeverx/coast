// How a world is drawn with its titles going round it.
import { pin, type Drawing } from './leaning';
const TURN = 2 * Math.PI, POSTER = 2 / 3; // by hand: `--shape-poster`
type Round = { slot: string; column: number; of: number; angle: number };

/** So many on one round, evenly. What passes the far side comes back as another. */
const round = (places: number, went: number, many: number): Round[] => Array.from({ length: many ? places : 0 }, (_, i) => {
  const angle = i / places + went, times = Math.floor(angle + 0.25); // by hand: the far side is a quarter before where it begins
  return { slot: `${i} ${times}`, column: i, of: i % many, angle: angle * TURN };
});
/** Nearest is 1, farthest 0. */
const nearness = ({ angle }: Round) => (Math.sin(angle) + 1) / 2;

/** by hand: how far out its titles go, how large they are, the far ones less, and how many places there are */
const OUT = 0.63, TITLE = 0.32, FAR = 0.48, PLACES = 7;
/** An orbit of its own for every planet: how much it leans, either way, how flat it lies, which way round it goes and where it begins: with none of them right before the middle, where its name is. by hand: a quarter round is in front, and from almost level to as steep as fits, and always flat enough for the far ones to pass behind the planet */
const orbit = (any: () => number = Math.random) => ({ leans: (any() < 0.5 ? -1 : 1) * (0.08 + 0.32 * any()), flat: 0.06 + 0.06 * any(), way: any() < 0.5 ? -1 : 1, begins: 0.25 + (Math.floor(any() * PLACES) + 0.5) / PLACES });

/** The titles of a planet round it, behind it and before it. On canvases of their own, so the glass comes over the planet alone. The planet itself is a `ball`. */
export const planet = (): Drawing<Round> => {
  const { leans, flat, way, begins } = orbit(), cos = Math.cos(leans), sin = Math.sin(leans);
  return {
    pace: () => 0.05, first: 1, // by hand: once round in 20 seconds
    spots: (_, __, went, many) => round(PLACES, way * went + begins, many),
    paint: ({ pen, part, height, picture, look }, spots) => {
      if (part === 'world') return;
      for (const one of [...spots].sort((a, b) => nearness(a) - nearness(b))) {
        const near = nearness(one), art = picture(one.of + 1);
        if (!art || (near >= 0.5) !== (part === 'before')) continue;
        const high = height * TITLE * (FAR + (1 - FAR) * near), along = Math.cos(one.angle) * height * OUT, off = Math.sin(one.angle) * height * flat;
        pin(pen, { x: along * cos - off * sin - (high * POSTER) / 2, y: along * sin + off * cos - high / 2, width: high * POSTER, height: high }, (look.corner / 1.6) * (FAR + (1 - FAR) * near), art, (1 - near) * 0.6); // by hand: smaller posters have smaller corners
      }
    },
  };
};
