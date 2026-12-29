// The one way a day and a time are written, everywhere: in English, like the rest of what the kit says, in the order and on the clock of whoever's browser it is.

/** The English of where a browser is from: `de-DE` writes like English in Germany, `3 March` and `20:30`. English itself stays the one it is. */
export function englishOf(browser: string): string {
  const at = new Intl.Locale(browser).maximize();
  return at.language === 'en' ? browser : `en-${at.region ?? 'GB'}`;
}
let english: string | undefined;
/** Making one takes long, and a page needs the same few over and over. */
const made = new Map<string, Intl.DateTimeFormat>();
/** For a test: writes as that browser would, or as this one again. */
export function writeAs(browser?: string) { english = browser && englishOf(browser); made.clear(); }
function format(options: Intl.DateTimeFormatOptions) {
  english ??= englishOf(new Intl.DateTimeFormat().resolvedOptions().locale);
  const name = JSON.stringify(options), had = made.get(name) ?? new Intl.DateTimeFormat(english, options);
  made.set(name, had);
  return had;
}

/** A day, or a part of one, like `{ weekday: 'long' }`. */
export const written = (at: Date | number, options: Intl.DateTimeFormatOptions) => format(options).format(at);
/** From one day to another: `4 to 10 January`, `January 4 to 10`. */
export const writtenFrom = (from: Date | number, to: Date | number, options: Intl.DateTimeFormatOptions) => format(options).formatRange(from, to).replace(/\s*–\s*/, ' to ');
/** Whether its clock goes round twice a day, so a time needs AM or PM. */
export const twice = () => /^h1[12]$/.test(format({ hour: 'numeric' }).resolvedOptions().hourCycle ?? '');
const hours = () => format({ hour: twice() ? 'numeric' : '2-digit', minute: '2-digit' });
/** `20:30`, or `8:30 PM`, which stays on one line. */
export const timed = (at: Date | number) => hours().format(at).replace(/\s/g, '\u00a0');
/** The same without AM or PM, for where that is clear. */
export const bareTimed = (at: Date | number) => hours().formatToParts(at).filter(({ type }) => type !== 'dayPeriod').map(({ value }) => value).join('').trim();
/** Whether the month is said before the day. */
export const monthFirst = () => format({ day: 'numeric', month: 'long' }).formatToParts(0).find(({ type }) => type !== 'literal')?.type === 'month';
