// What someone keeps up, in words. No looks in here.
import type { Kept } from '#lib/profile/kept.js';
import type { Face } from 'coastal';
import { picturesOf } from '../pictures';

export type Keeps = { many: number; name: string; line?: string; art: string; faces?: Face[] };

const names: Record<Kept['kind'], string> = { nights: 'Nights in a row', fridays: 'Fridays with a movie', weeks: 'Weeks with a friend', directors: 'New directors this year' };

/** A day as the calendar of whoever it is about has it, whatever the time zone here. */
const monthOf = (day: string, now: Date) => {
  const [year, month] = day.split('-').map(Number) as [number, number];
  return `In ${new Date(year, month - 1).toLocaleDateString('en-GB', { month: 'long', ...(year !== now.getFullYear() && { year: 'numeric' }) })}`;
};
/** One without a picture cannot stand there, as its number is cut out of it. */
export const keepsOf = (all: Kept[], now = new Date()): Keeps[] => all.flatMap(({ kind, many, last, art, friend }) => {
  const picture = picturesOf(art, true, 'large')[0];
  return picture ? [{
    many, art: picture, name: friend ? `Weeks with ${friend.username}` : names[kind],
    ...(kind !== 'directors' && { line: monthOf(last, now) }), ...(friend && { faces: [{ name: friend.username, art: friend.avatar ?? undefined }] }),
  }] : [];
});
