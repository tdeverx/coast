import type { NoteContent } from './note';

/** A note and when it happened. */
export type Moment = {
  note: NoteContent;
  /** In milliseconds, like `Date.now()`. */
  at: number;
  /** It needs an answer, so it still belongs to now. Once answered, leave this out and it takes its place in the past. */
  waits?: boolean;
  /** Too small for glass of its own: one line of quiet text beside the time. */
  quiet?: boolean;
};
export type Line =
  | { kind: 'day'; key: string; text: string; lit: boolean }
  | { kind: 'moment'; key: string; moment: Moment; fresh: boolean }
  | { kind: 'looked' | 'now'; key: string; at: number };

/** Making one takes long, and there is one or two for every line. */
const formats = new Map<string, Intl.DateTimeFormat>();
function format(options: Intl.DateTimeFormatOptions) {
  const name = JSON.stringify(options);
  if (!formats.has(name)) formats.set(name, new Intl.DateTimeFormat(undefined, options));
  return formats.get(name)!;
}
const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
/** Today, Yesterday, a weekday for the rest of a week, and then a date. */
export function day(at: number, now: number): string {
  // Rounded, since the day the clocks change is an hour shorter or longer.
  const ago = Math.round((midnight(now) - midnight(at)) / 86_400_000);
  if (ago <= 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  const year = new Date(at).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric';
  // by hand: days of a week
  return format(ago < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'short', year }).format(at);
}
/** 8:46, without the AM or PM: the line it stands on already says what came before what. */
export const time = (at: number) =>
  format({ hour: 'numeric', minute: '2-digit' }).formatToParts(at).filter(({ type }) => type !== 'dayPeriod').map(({ value }) => value).join('').trim();
/** For what waits, which has no day above it: the time when that was today, or else the day. */
export const short = (at: number, now: number) => (midnight(at) === midnight(now) ? time(at)
  // by hand: days until the same weekday comes round
  : format(now - at < 6 * 86_400_000 ? { weekday: 'short' } : { day: 'numeric', month: 'short' }).format(at));

/** What happened since, apart from what waits, which stands at now anyway. */
export const since = (moments: Moment[], looked: number) => moments.filter(({ at, waits }) => !waits && at > looked).length;

/**
 * Time runs down: the past first, then now, and under it what still needs an answer.
 * `mark` is where someone last looked. Without it, everything has been seen and there is no such line.
 */
export function lay(moments: Moment[], now: number, looked: number, mark?: number): Line[] {
  const lines: Line[] = [], sorted = moments.toSorted((a, b) => a.at - b.at);
  const line = (moment: Moment): Line => ({ kind: 'moment', key: moment.note.id, moment, fresh: moment.at > looked });
  let last: string | undefined, open = mark;
  const date = (at: number) => {
    const text = day(at, now);
    if (text !== last) lines.push({ kind: 'day', key: `day ${midnight(at)}`, text, lit: mark !== undefined && open === undefined });
    last = text;
  };
  for (const moment of sorted) {
    if (moment.waits) continue;
    if (open !== undefined && moment.at > open) {
      date(open);
      lines.push({ kind: 'looked', key: 'looked', at: open });
      open = undefined;
    }
    date(moment.at);
    lines.push(line(moment));
  }
  return [...lines, { kind: 'now', key: 'now', at: now }, ...sorted.filter(({ waits }) => waits).map(line)];
}
