import type { MotionName } from '../../coastal/tokens/motion';

/** How a part of the words stands at one moment: moved by `x` and `y` px, how much of it is there, and how far out of focus, in px. */
export type Put = { x?: number; y?: number; there: number; blur?: number; scale?: number };
/** The name, and everything under it. */
export type Words = readonly [name: Put, rest: Put];
export type Take = {
  no: number; name: string;
  /** One line for the list. */
  how: string;
  suits: string; but: string;
  shader: string;
  /** One of the kit's three movements, or a time of its own in seconds, which the kit does not have yet. */
  on: MotionName | number;
  /** It goes on moving between two turns. */
  live?: boolean;
  /** The next title waits in the corner. */
  waits?: boolean;
  /** How much of the dark under the words is there. */
  veil?: (p: number) => number;
  /** The words that leave and the ones that come. `wide` is how wide the hero is. */
  words: (p: number, d: number, wide: number) => { old: Words; next: Words };
};

const e = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** As the kit's refocus: out of focus while it is not all there. */
const soft = (there: number, more: Omit<Put, 'there' | 'blur'> = {}): Put => ({ there, blur: 12 * (1 - there), ...more });
const plain = (there: number, more: Omit<Put, 'there'> = {}): Put => ({ there, ...more });
const refocus = (gone: number, from: number) => (p: number) => ({ old: [soft(1 - e(0, gone, p)), soft(1 - e(0, gone, p))], next: [soft(e(from, 1, p)), soft(e(from, 1, p))] }) as { old: Words; next: Words };

export const takes: Take[] = [
  { no: 0, name: 'As it is now', shader: 'now', on: 'refocus', how: 'One picture fades into the other, the words come into focus.', suits: 'Comparing the others with it.', but: 'Halfway you see both pictures through each other.', words: refocus(1, 0) },
  { no: 1, name: 'Pull focus', shader: 'focus', on: 1.1, how: 'The camera loses focus on one title and finds it on the next, lights open into soft discs.', suits: 'Every title, and a hero that turns by itself. It is what the words already do, now for the picture too.', but: 'Dark pictures have few lights, so there it is quieter.', words: refocus(0.45, 0.55) },
  { no: 2, name: 'Layers', shader: 'layers', on: 'push', how: 'The next one slides over, the one before steps back and dims.', suits: 'Matching how pages already change in Coast.', but: 'The least special one, since pages do it already.',
    words: (p, d, wide) => ({ old: [plain(1 - e(0, 0.4, p), { x: -d * p * wide * 0.22 }), plain(1 - e(0, 0.4, p), { x: -d * p * wide * 0.22 })], next: [plain(e(0.1, 0.6, p), { x: d * (1 - p) * wide }), plain(e(0.2, 0.8, p), { x: d * (1 - p) * wide })] }) },
  { no: 3, name: 'Strip', shader: 'strip', on: 'push', how: 'All titles hang side by side. The pictures move slower than their frames, like looking through windows.', suits: 'Going through them by hand, with two fingers or a thumb.', but: 'Turning by itself, it is a lot of movement at the top of the page.',
    words: (p, d, wide) => ({ old: [plain(1, { x: -d * p * wide }), plain(1, { x: -d * p * wide * 1.05 })], next: [plain(1, { x: d * (1 - p) * wide }), plain(1, { x: d * (1 - p) * wide * 1.05 })] }) },
  { no: 4, name: 'Up next', shader: 'card', on: 'carry', waits: true, how: 'The next title waits as a card in the corner, and grows until it is the hero. Going back puts it back there.', suits: 'Knowing what comes, and pressing it if you want it now.', but: 'Something new stands on the hero all the time.',
    words: refocus(0.35, 0.5) },
  { no: 5, name: 'Step back', shader: 'back', on: 1.5, how: 'The view steps back until the titles stand in a row, moves one along, and goes in again.', suits: 'Showing that there are more of them, and where you are.', but: 'Long, so better by hand than every ten seconds.', veil: (p) => 1 - e(0, 0.3, p) * (1 - e(0.7, 1, p)),
    words: (p) => ({ old: [soft(1 - e(0, 0.2, p)), soft(1 - e(0, 0.15, p))], next: [soft(e(0.75, 0.95, p)), soft(e(0.82, 1, p))] }) },
  { no: 6, name: 'Through the name', shader: 'name', on: 1.7, how: 'The logo that is there comes towards you, the next picture opens up inside its letters, and you fly through one of them.', suits: 'The one people remember. Good for a premiere or a picked title.', but: 'Too much for every turn, and a title without a logo uses its name in letters.',
    veil: (p) => 1 - 0.85 * e(0, 0.15, p) * (1 - e(0.7, 0.95, p)),
    words: (p) => ({ old: [plain(1 - e(0.03, 0.08, p)), soft(1 - e(0, 0.12, p))], next: [soft(e(0.8, 1, p)), soft(e(0.84, 1, p))] }) },
  { no: 7, name: 'Slats', shader: 'slats', on: 1.2, how: 'The picture is a wall of slats that turn over one after another, like an old billboard.', suits: 'Something playful, and it goes with the slices on show pages.', but: 'Cuts through faces while it turns.',
    words: (p) => ({ old: [plain(1 - e(0.05, 0.3, p), { y: -12 * e(0, 0.35, p) }), plain(1 - e(0, 0.25, p), { y: -12 * e(0, 0.3, p) })], next: [plain(e(0.4, 0.7, p), { y: 12 * (1 - e(0.35, 0.75, p)) }), plain(e(0.5, 0.85, p), { y: 12 * (1 - e(0.45, 0.9, p)) })] }) },
  { no: 8, name: 'Light first', shader: 'light', on: 1.4, how: 'The brightest parts of the next picture come through first, the dark ones last.', suits: 'A calm turn that looks different for every title.', but: 'Between two very dark pictures it is close to a fade.', words: refocus(0.4, 0.5) },
  { no: 9, name: 'Lights down', shader: 'dark', on: 2.4, how: 'The light goes out, the next name stands in the dark by itself, then its picture comes up.', suits: 'The feeling of a cinema, and logos.', but: 'The slowest one. For a moment there is no picture. In light mode it goes through white, which is less like a cinema.',
    words: (p) => ({ old: [plain(1 - e(0, 0.24, p)), plain(1 - e(0, 0.16, p))], next: [plain(e(0.36, 0.52, p), { scale: 1.05 - 0.05 * e(0.36, 1, p) }), plain(e(0.74, 0.96, p))] }) },
  { no: 10, name: 'Slow camera', shader: 'drift', on: 2.2, live: true, how: 'The picture is always moving in very slowly, and melts into the next without stopping.', suits: 'A hero that feels alive without a trailer.', but: 'It never stands still, so it costs power the whole time the hero is in sight.',
    words: (p, d) => ({ old: [plain(1 - e(0, 0.5, p), { x: -d * 16 * e(0, 0.5, p) }), plain(1 - e(0, 0.42, p), { x: -d * 16 * e(0, 0.5, p) })], next: [plain(e(0.5, 0.92, p), { x: d * 16 * (1 - e(0.5, 1, p)) }), plain(e(0.58, 1, p), { x: d * 16 * (1 - e(0.55, 1, p)) })] }) },
];
