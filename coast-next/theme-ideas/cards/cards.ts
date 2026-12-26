// Twenty ways to draw one theme as a square. Each is a list of pieces on a square of 100 by 100: real glass of one of the three materials, or something quiet that stands on it.
import type { IconName, Slot } from '../../../coastal';

export type Piece =
  | { is: Slot; x: number; y: number; w: number; h: number; shape?: 'round' | 'circle' | 'corner'; icon?: IconName; says?: string; name?: boolean; role?: 'hero' | 'title' | 'body' | 'small'; holds?: Piece[] }
  | { is: 'line'; x: number; y: number; w: number; h?: number }
  | { is: 'text'; x: number; y: number; w: number; says?: string; name?: boolean; role?: 'hero' | 'title' | 'body' | 'small' }
  | { is: 'icon'; x: number; y: number; icon: IconName }
  | { is: 'picture'; x: number; y: number; w: number; h: number }
  | { is: 'shade' };
export type CardIdea = { name: string; line: string; art?: boolean; under?: boolean; /** The picture shows only inside the outline of its pieces, and the card is as large as they are. */ clip?: boolean; pieces: (on: boolean, name: string) => Piece[] };

const P = 'primary', S = 'secondary', C = 'controls';
export const cardIdeas: CardIdea[] = [
  { name: 'Player', line: 'A small player on a picture.', art: true, under: true, pieces: () => [
    { is: P, x: 6, y: 6, w: 22, h: 22, shape: 'circle', icon: 'play' },
    { is: S, x: 6, y: 70, w: 88, h: 24 }, { is: 'line', x: 14, y: 81, w: 72 }, { is: C, x: 44, y: 74, w: 26, h: 16 },
  ] },
  { name: 'Poster', line: 'A media card: badges in the corners, the name in its foot.', art: true, pieces: () => [
    { is: P, x: 6, y: 6, w: 36, h: 17, icon: 'star', says: '4.5', role: 'small' }, { is: P, x: 71, y: 6, w: 23, h: 17, says: '4K', role: 'small' },
    { is: S, x: 6, y: 73, w: 88, h: 21, name: true }, 
  ] },
  { name: 'Plate', line: 'No picture: a plate of the theme with a switch and a button.', pieces: () => [
    { is: S, x: 0, y: 0, w: 100, h: 100, shape: 'corner' , holds: [{ is: 'text', x: 10, y: 10, w: 80, name: true },
    { is: 'line', x: 10, y: 68, w: 38, h: 20 }, { is: C, x: 26, y: 70, w: 20, h: 16 }, { is: P, x: 68, y: 66, w: 24, h: 24, shape: 'circle', icon: 'play' }] },
  ] },
  { name: 'Rounds', line: 'Three rounds over each other, one of each material.', art: true, clip: true, under: true, pieces: () => [
    { is: S, x: 8, y: 8, w: 50, h: 50, shape: 'circle' }, { is: P, x: 42, y: 8, w: 50, h: 50, shape: 'circle' }, { is: C, x: 25, y: 40, w: 50, h: 50, shape: 'circle' },
  ] },
  { name: 'Bands', line: 'Three bands across the picture, the name on the middle one.', art: true, pieces: () => [
    { is: P, x: 6, y: 6, w: 88, h: 26 }, { is: S, x: 6, y: 37, w: 88, h: 26, name: true }, { is: C, x: 6, y: 68, w: 88, h: 26 },
  ] },
  { name: 'Sidebar', line: 'Coast in small: the sidebar open over a picture.', art: true, under: true, pieces: () => [
    { is: S, x: 46, y: 0, w: 54, h: 100, shape: 'corner', holds: [{ is: 'line', x: 54, y: 12, w: 34 }, { is: 'line', x: 54, y: 24, w: 24 }, { is: 'line', x: 54, y: 36, w: 30 }, { is: 'line', x: 54, y: 72, w: 38, h: 18 }, { is: C, x: 71, y: 74, w: 19, h: 14 }] }, { is: P, x: 8, y: 8, w: 24, h: 24, shape: 'circle', icon: 'play' },
  ] },
  { name: 'Search', line: 'The search pill with the name in it, and a play button.', art: true, pieces: () => [
    { is: S, x: 6, y: 6, w: 88, h: 22, icon: 'search', name: true }, { is: P, x: 64, y: 64, w: 30, h: 30, shape: 'circle', icon: 'play' }, { is: C, x: 6, y: 78, w: 24, h: 16 },
  ] },
  { name: 'Initial', line: 'One large round with the first letter of the name.', art: true, under: true, pieces: (_, name) => [
    { is: S, x: 16, y: 16, w: 68, h: 68, shape: 'circle', says: name[0], role: 'hero' }, { is: P, x: 8, y: 8, w: 22, h: 22, shape: 'circle' }, { is: C, x: 68, y: 66, w: 24, h: 24, shape: 'circle' },
  ] },
  { name: 'Menu', line: 'A menu on a picture, one line under a finger.', art: true, pieces: () => [
    { is: S, x: 10, y: 8, w: 80, h: 84, shape: 'corner' , holds: [{ is: 'text', x: 18, y: 15, w: 64, name: true }, { is: C, x: 14, y: 38, w: 72, h: 20 }, { is: 'line', x: 20, y: 46, w: 36 },
    { is: 'line', x: 20, y: 68, w: 44 }, { is: 'line', x: 20, y: 80, w: 28 }, { is: P, x: 70, y: 13, w: 14, h: 14, shape: 'circle' }] },
  ] },
  { name: 'Segment', line: 'A segment across the middle, the lens on one half.', art: true, under: true, pieces: (on) => [
    { is: P, x: 39, y: 8, w: 22, h: 22, shape: 'circle', icon: 'play' }, { is: S, x: 6, y: 40, w: 88, h: 26 },
    { is: 'line', x: 20, y: 52, w: 16 }, { is: 'line', x: 64, y: 52, w: 16 }, { is: C, x: on ? 50 : 9, y: 43, w: 41, h: 20 },
  ] },
  { name: 'Lens', line: 'One big lens that bends the picture, the name on a chip.', art: true, pieces: () => [
    { is: P, x: 10, y: 6, w: 62, h: 62, shape: 'circle' }, { is: C, x: 62, y: 48, w: 22, h: 22, shape: 'circle' }, { is: S, x: 6, y: 76, w: 88, h: 18, name: true, role: 'small' },
  ] },
  { name: 'Fader', line: 'A tall slider down the side, a badge in the corner.', art: true, under: true, pieces: (on) => [
    { is: S, x: 72, y: 6, w: 22, h: 88 }, { is: 'line', x: 82, y: 14, w: 2, h: 72 }, { is: C, x: 74, y: on ? 12 : 52, w: 18, h: 26 }, { is: P, x: 6, y: 6, w: 34, h: 17, says: '4K', role: 'small' },
  ] },
  { name: 'Sheets', line: 'Three sheets fanned from corner to corner.', art: true, clip: true, under: true, pieces: () => [
    { is: S, x: 6, y: 6, w: 54, h: 54, shape: 'corner' }, { is: P, x: 23, y: 23, w: 54, h: 54, shape: 'corner' }, { is: C, x: 40, y: 40, w: 54, h: 54, shape: 'corner' },
  ] },
  { name: 'Quarters', line: 'Four quarters: the picture bare, and once under each material.', art: true, pieces: () => [
    { is: P, x: 52, y: 0, w: 48, h: 48, shape: 'corner' }, { is: S, x: 0, y: 52, w: 48, h: 48, shape: 'corner', name: true, role: 'small' }, { is: C, x: 52, y: 52, w: 48, h: 48, shape: 'corner' },
  ] },
  { name: 'Pill', line: 'One pill across the middle that holds a button, the name and a knob.', art: true, clip: true, pieces: () => [
    { is: S, x: 5, y: 35, w: 90, h: 30, holds: [{ is: P, x: 9, y: 39, w: 22, h: 22, shape: 'circle', icon: 'play' }, { is: 'text', x: 34, y: 43, w: 36, name: true, role: 'small' }, { is: C, x: 72, y: 41, w: 18, h: 18, shape: 'circle' }] },
  ] },
  { name: 'Words', line: 'The name large on a plate of the theme, two rounds under it.', pieces: () => [
    { is: S, x: 0, y: 0, w: 100, h: 100, shape: 'corner' , holds: [{ is: 'text', x: 10, y: 12, w: 80, name: true, role: 'title' },
    { is: P, x: 10, y: 68, w: 22, h: 22, shape: 'circle' }, { is: C, x: 36, y: 68, w: 22, h: 22, shape: 'circle' }] },
  ] },
  { name: 'Frame', line: 'A framed picture: the frame is the theme, a badge on the picture.', pieces: () => [
    { is: S, x: 0, y: 0, w: 100, h: 100, shape: 'corner' , holds: [{ is: 'picture', x: 8, y: 8, w: 84, h: 58 }, { is: P, x: 13, y: 13, w: 30, h: 16, says: '4K', role: 'small' },
    { is: 'text', x: 10, y: 74, w: 56, name: true, role: 'small' }, { is: C, x: 70, y: 73, w: 22, h: 15 }] },
  ] },
  { name: 'Horizon', line: 'Picture above, a plate below, a button where they meet.', art: true, pieces: () => [
    { is: S, x: 0, y: 54, w: 100, h: 46, shape: 'corner', holds: [{ is: 'text', x: 9, y: 70, w: 56, name: true }, { is: C, x: 68, y: 78, w: 24, h: 14 }] }, { is: P, x: 66, y: 40, w: 28, h: 28, shape: 'circle', icon: 'play' },
  ] },
  { name: 'Switch', line: 'One big switch. The theme in use is the one switched on.', art: true, under: true, pieces: (on) => [
    { is: S, x: 6, y: 26, w: 88, h: 48 }, { is: C, x: on ? 48 : 10, y: 30, w: 42, h: 40 }, { is: P, x: 39, y: 4, w: 22, h: 18, role: 'small', says: on ? 'On' : 'Off' },
  ] },
  { name: 'Hero', line: 'The top of For You: the name on the picture, Play and one more.', art: true, pieces: () => [
    { is: 'shade' }, { is: 'text', x: 7, y: 50, w: 86, name: true, role: 'title' },
    { is: P, x: 6, y: 72, w: 46, h: 22, icon: 'play', says: 'Play' }, { is: S, x: 56, y: 72, w: 22, h: 22, shape: 'circle', icon: 'plus' }, { is: C, x: 80, y: 75, w: 14, h: 16 },
  ] },
];
