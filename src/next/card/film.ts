// A trailer as the kit takes it. No looks in here.
import type { Part } from 'coastal';
import type { VideoCrop } from '#lib/playback/crop.js';

export type Film = { src: string; part?: Part };

/** What the companion found to be film, as the kit takes it: in px of the video, or in shares of it. */
export const partOf = (crop: VideoCrop | null | undefined): Part | undefined =>
  !crop ? undefined
  : 'Width' in crop ? { x: crop.X, y: crop.Y, width: crop.Width, height: crop.Height }
  : { x: crop.left, y: crop.top, width: 1 - crop.left - crop.right, height: 1 - crop.top - crop.bottom, of: { width: 1, height: 1 } };
