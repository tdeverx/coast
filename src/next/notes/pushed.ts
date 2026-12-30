// What is said on the screen of a device while Coast is closed, in the same words as the note it would have been. The service worker shows it.
import type { PushTold } from '#lib/push/model.js';
import { askOf, noteOf, together, type Told } from './kinds';

export type Screen = { title: string; body?: string; /** One with the same takes its place. */ tag: string; /** Where pressing it leads. */ open: string; /** How many things it is about. */ many: number };
const activity = '/for-you?notifications=true';
/** For when Coast can't say what it is: nobody is signed in here any more, or it can't be reached. A browser wants something shown for every push. */
export const something: Screen = { title: 'Something new in Coast', tag: 'coast', open: activity, many: 1 };

export function screenOf({ entries, asks, runs }: PushTold): Screen {
  const all = new Map<string, Told[]>();
  for (const entry of entries) { const told = noteOf(entry, { runs }), id = told.same ?? entry.id; all.set(id, [...all.get(id) ?? [], told]); }
  for (const ask of asks) all.set(`ask ${ask.id}`, [askOf(ask)]);
  const one = [...all].map(([id, told]) => ({ id, told: together(told) })), first = one[0];
  if (!first) return something;
  if (one.length === 1) {
    const { words, open, side, waits, talk, holds } = first.told;
    // What has no page of its own is answered where it stands, and so is what holds several.
    return { title: words.title, body: words.line, tag: first.id, open: !open || talk || holds && holds.length > 1 ? (side === 'backstage' ? '/backstage' : waits && first.id.startsWith('ask ') ? '/for-you?friends=true' : activity) : open, many: 1 };
  }
  // by hand: as many lines as a phone shows without opening it
  const said = one.slice(0, 3).map(({ told }) => told.words.title), left = one.length - said.length;
  return { title: `${one.length} new in Coast`, body: [...said, ...(left ? [`and ${left} more`] : [])].join('\n'), tag: `coast ${first.id}`, open: one.every(({ told }) => told.side === 'backstage') ? '/backstage' : activity, many: one.length };
}
