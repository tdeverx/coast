import { tracks } from './data';
import { sum } from './draw';
/** How often you played each song. Made up. */
export const plays = [31, 42, 58, 24, 84, 40, 47, 35, 12, 22, 29, 98, 61, 66, 163, 29];
export const played = sum(plays), most = Math.max(...plays), length = sum(tracks.map(({ long }) => long));
/** Where each song begins, as a share of the record. */
export const starts = tracks.map((_, i) => sum(tracks.slice(0, i).map(({ long }) => long)) / length);
