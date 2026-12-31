// What stands in the squares of About, and what is too long for one. Movies, shows, books, comics, games, music, and whoever made them all say the same things under the same names, in the same order. No looks in here.
import type { Fact, FactContent, IconName } from 'coastal';
import { makerHref } from '#lib/media/makers.js';
import type { Trait } from '#lib/social/taste-said.js';
import { labelPath, pageTopic } from '#lib/topics.js';
import { long } from '../card/badges';
import { day } from '../when';
import type { Line } from './sheet';

/** by hand: more than a square with the room of two shows */
const MUCH = 90;
/** by hand: the first two say enough. Each stands by itself, so each leads to its own page */
export const FEW = 2;
/** What someone can do is no fact, and a long list of names is read as a line. Everything else is a square. */
export function apartOf(lines: readonly Line[]): { short: Line[]; long: Line[] } {
  const fits = ({ onclick, value, line = '' }: Line) => !onclick && (value ?? line).length <= MUCH;
  return { short: lines.filter(fits), long: lines.filter((one) => !fits(one)) };
}
/**
 * Everything About knows how to say, in the order it stands: when it was, how much of it there is, who made it, what it is, and what of it is here.
 * `was`: what those who know it call it. `each`: a list of names, of which each is a fact of its own. `date`: it can come as a day of a calendar.
 */
const facts: { label: string; icon: IconName; was?: string[]; each?: true; date?: true }[] = [
  { label: 'Released', icon: 'calendar', was: ['First published', 'Published', 'Release date'], date: true }, { label: 'First aired', icon: 'calendar', date: true }, { label: 'Aired', icon: 'calendar', date: true }, { label: 'Last aired', icon: 'history', date: true },
  { label: 'Status', icon: 'broadcast', was: ['Release status'] }, { label: 'Born', icon: 'calendar', date: true }, { label: 'Died', icon: 'history', date: true },
  { label: 'Length', icon: 'clock', was: ['Typical playtime'] }, { label: 'Seasons', icon: 'layers' }, { label: 'Episodes', icon: 'list' }, { label: 'Pages', icon: 'book' }, { label: 'Songs', icon: 'music' }, { label: 'Records', icon: 'collection' }, { label: 'Movies', icon: 'film' }, { label: 'Shows', icon: 'tv' },
  { label: 'Known as', icon: 'user' }, { label: 'Creator', icon: 'user' }, { label: 'Director', icon: 'user' }, { label: 'Author', icon: 'user', was: ['Authors'], each: true }, { label: 'By', icon: 'user' }, { label: 'Writer', icon: 'user', was: ['Writers'], each: true },
  { label: 'Artist', icon: 'user', each: true }, { label: 'Penciller', icon: 'user', each: true }, { label: 'Inker', icon: 'user', each: true }, { label: 'Colorist', icon: 'user', each: true }, { label: 'Letterer', icon: 'user', each: true }, { label: 'Cover', icon: 'user', each: true }, { label: 'Editor', icon: 'user', each: true },
  { label: 'Developer', icon: 'user', was: ['Developers'], each: true }, { label: 'Porting', icon: 'user' }, { label: 'Support', icon: 'user' },
  { label: 'Network', icon: 'tv' }, { label: 'Studio', icon: 'film' }, { label: 'Publisher', icon: 'collection', was: ['Publishers'], each: true },
  { label: 'Genre', icon: 'layers' }, { label: 'Theme', icon: 'layers' }, { label: 'Part of', icon: 'layers' }, { label: 'Game type', icon: 'puzzle' }, { label: 'Edition', icon: 'collection' },
  { label: 'Language', icon: 'globe' }, { label: 'From', icon: 'globe' }, { label: 'Age rating', icon: 'shield' }, { label: 'Platforms', icon: 'gamepad' },
  { label: 'Your copy', icon: 'hd' }, { label: 'In your library', icon: 'library' }, { label: 'The oldest', icon: 'history' }, { label: 'The newest', icon: 'calendar' }, { label: 'With you since', icon: 'heart' }, { label: 'Source', icon: 'file', was: ['Metadata'] },
];
const places = new Map(facts.flatMap((one, at) => [one.label, ...(one.was ?? [])].map((label) => [label.toLowerCase(), { ...one, at }] as const)));
/** What says nothing: that something is out already has its day, and that a game is a game. */
const plain = new Set(['Status Released', 'Game type Main game', 'Game type Main Game']);
/** `20h` as it is written everywhere else. */
const hours = (said: string) => { const [, much] = /^([\d.]+)h$/.exec(said) ?? []; return much ? long(Math.round(Number(much) * 60)) : said; };
const isDay = /^\d{4}-\d{2}-\d{2}/;
/** The same names, the same order and the same way to write a day, whoever it comes from. What is not known here comes last, as it is. */
export function inOrder(lines: readonly Line[]): Line[] {
  const all = lines.flatMap((one): { at: number; line: Line }[] => {
    const place = places.get(one.label.toLowerCase()), said = one.value ?? one.line;
    if (one.onclick || !place) return [{ at: facts.length + (one.onclick ? 1 : 0), line: one }];
    if (plain.has(`${place.label} ${said}`)) return [];
    if (place.label === 'Length' && said) return [{ at: place.at, line: { ...one, label: place.label, icon: one.icon ?? place.icon, value: hours(said), line: undefined } }];
    const names = place.each && !one.href && said ? said.split(', ') : [], made = { ...one, label: place.label, icon: one.icon ?? place.icon };
    if (names.length > 1 && names.length <= FEW) return names.map((value) => ({ at: place.at, line: { ...made, value, line: undefined } }));
    return [{ at: place.at, line: place.date && said && isDay.test(said) ? { ...made, value: day(`${said.slice(0, 10)}T12:00:00`), line: undefined } : made }];
  });
  // Two who know it can say the same thing.
  const seen = new Set<string>(), key = ({ label, value, line }: Line) => `${label} ${value ?? line ?? ''}`;
  return all.sort((one, other) => one.at - other.at).flatMap(({ line }) => (seen.has(key(line)) ? [] : (seen.add(key(line)), [line])));
}
export const factOf = ({ icon, label, value, line, href, away }: Line): FactContent => ({ icon: icon ?? places.get(label.toLowerCase())?.icon ?? 'info', label, value: value ?? line, href, away });
/** Resolved names from the same catalogue as the page itself. */
export const topicFacts = (names: readonly string[], leads: boolean) => names.map((label): string | Fact => leads ? { label, href: labelPath(label) } : label);
/** A theme is a family of what a title is about, everything else is a genre. */
export const topicKind = (name: string) => (pageTopic(name)?.trait.startsWith('tag:') ? 'Theme' : 'Genre');
export const topicLines = (names: readonly string[], leads: boolean): Line[] => names.map(value => ({ label: topicKind(value), value, href: leads ? labelPath(value) : undefined }));
/** Provider facts may group all genres or subjects into one unlinked string. */
export const detailsWithTopics = (facts: { label: string; value?: string | number }[], names: readonly string[], leads: boolean): Line[] =>
  [...facts.flatMap(({ label, value }): Line[] => (label === 'Genres' || label === 'Subjects' || !value ? [] : [{ label, line: String(value), long: true }])), ...topicLines(names, leads)];
/** When the first of them was and when the last, by their years. One year alone says it once. */
export function spanOf(years: readonly (number | null | undefined)[]): Line[] {
  const known = years.filter((year): year is number => !!year), first = Math.min(...known), last = Math.max(...known);
  return !known.length ? [] : [{ label: 'The oldest', value: String(first) }, ...(last > first ? [{ label: 'The newest', value: String(last) }] : [])];
}
export const topicHref = (trait: Trait, name: string) => trait.startsWith('genre:') || trait.startsWith('tag:') && pageTopic(name) ? labelPath(name) : undefined;
/** A topic, a studio and a credited person have pages of their own. */
export const traitHref = (trait: Trait, name: string) => (trait.startsWith('person:') ? `/people/${trait.slice(7)}` : trait.startsWith('studio:') ? makerHref('studios', name) : topicHref(trait, name));
