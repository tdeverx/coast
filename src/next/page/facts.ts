// What stands in the squares of About, and what is too long for one. No looks in here.
import type { Fact, FactContent, IconName } from 'coastal';
import { makerHref } from '#lib/media/makers.js';
import type { Trait } from '#lib/social/taste-said.js';
import { labelPath, pageTopic } from '#lib/topics.js';
import type { Line } from './sheet';

/** by hand: more than a square with the room of two shows */
const MUCH = 90;
/** What someone can do is no fact, and a long list of names is read as a line. Everything else is a square. */
export function apartOf(lines: readonly Line[]): { short: Line[]; long: Line[] } {
  const fits = ({ onclick, value, line = '' }: Line) => !onclick && (value ?? line).length <= MUCH;
  return { short: lines.filter(fits), long: lines.filter((one) => !fits(one)) };
}
/** What books, comics and games say about themselves comes without a sign. The first that fits its label counts. */
const signs: [RegExp, IconName][] = [
  [/publish(ed|er)|released/i, 'calendar'], [/author|writer|artist|penciller|inker|colorist|letterer|editor|cover|developer|creator/i, 'user'], [/pages/i, 'book'], [/time|length/i, 'clock'],
  [/genre|theme|mode|perspective|type/i, 'layers'], [/rating/i, 'shield'], [/platform/i, 'gamepad'], [/language/i, 'globe'], [/metadata|source/i, 'file'], [/franchise|series|collection/i, 'collection'],
];
const signOf = (label: string): IconName => (/^publisher/i.test(label) ? 'collection' : signs.find(([of]) => of.test(label))?.[1] ?? 'info');
export const factOf = ({ icon, label, value, line, href, away }: Line): FactContent => ({ icon: icon ?? signOf(label), label, value: value ?? line, href, away });
/** Resolved names from the same catalogue as the page itself. */
export const topicFacts = (names: readonly string[], leads: boolean) => names.map((label): string | Fact => leads ? { label, href: labelPath(label) } : label);
export const topicLines = (names: readonly string[], leads: boolean): Line[] => names.map(value => ({
  icon: 'layers', label: pageTopic(value)?.trait.startsWith('tag:') ? 'Theme' : 'Genre', value, href: leads ? labelPath(value) : undefined,
}));
/** Provider facts may group all genres or subjects into one unlinked string. */
export function detailsWithTopics(facts: { label: string; value?: string | number }[], names: readonly string[], leads: boolean): Line[] {
  const details: Line[] = [];
  let at: number | undefined;
  for (const { label, value } of facts) {
    if (label === 'Genres' || label === 'Subjects') at ??= details.length;
    else if (value) details.push({ label, line: String(value), long: true });
  }
  details.splice(at ?? details.length, 0, ...topicLines(names, leads));
  return details;
}
export const topicHref = (trait: Trait, name: string) => trait.startsWith('genre:') || trait.startsWith('tag:') && pageTopic(name) ? labelPath(name) : undefined;
/** A topic, a studio and a credited person have pages of their own. */
export const traitHref = (trait: Trait, name: string) => (trait.startsWith('person:') ? `/people/${trait.slice(7)}` : trait.startsWith('studio:') ? makerHref('studios', name) : topicHref(trait, name));
