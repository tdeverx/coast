import { startPattern, type Pattern } from './pattern';

/** What something stands on while it is looked at. */
export type Ground = {
  /** Its own picture, marks on a colour, the dots of a canvas, or nothing but the page colour. */
  on: 'art' | 'pattern' | 'dots' | 'none';
  /** Which picture, where there are several to pick from. */
  art?: string;
  pattern: Pattern;
};
export const startGround: Ground = { on: 'art', pattern: startPattern };
