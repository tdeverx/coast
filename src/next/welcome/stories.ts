// What happened while someone was away, as sentences. The words are those of the notes, put the way someone would tell it. No looks in here.
import type { Face, NoteAction } from 'coastal';
import type { One } from '../notes/gather';
import { headOf } from '../notes/gather';
import { kinOf } from '../notes/kinds';

/** Someone or something named in a sentence. */
export type Named = { name: string; art?: string; someone?: boolean; open?: () => void };
export type Story = { id: string; words: (string | Named)[]; actions?: NoteAction[] };
/** What opens from a name. */
export type Leads = { someone: (name: string) => (() => void) | undefined };

/** A sentence ends once. */
const ends = (text: string) => (/[.!?…]”?$/.test(text) ? text : `${text}.`);
const both = (title: string, line?: string) => [title, line].filter((part) => !!part).map((part) => ends(part!)).join(' ');

/** What a note says, as one sentence where it can be one. `about` is what it is about, by name. */
export function tells(title: string, line: string | undefined, about: string | undefined): string {
  if (/ said yes$/.test(title)) return `You and ${title.replace(/ said yes$/, '')} are friends now.`;
  if (!about) return both(title, line);
  const rest = line?.startsWith(`${about}, `) ? line.slice(about.length) : '';
  if (/ saved you a seat$/.test(title)) return `${title} for ${about}.`;
  if (/ thinks you’d like this$/.test(title)) return `${title.replace(/this$/, about)}.`;
  if (/ asks you along$/.test(title)) return `${title} to ${about}${rest}.`;
  if (/ your rating$/.test(title)) return `${title} of ${about}.`;
  if (/ answered your (comment|review)$/.test(title)) return `${title} on ${about}.`;
  if (/ has almost caught up$/.test(title)) return `${title.replace(/has almost caught up$/, 'is one episode behind you on')} ${about}.`;
  if (/ is on your episode$/.test(title)) return `${title} of ${about}.`;
  return both(title, line);
}

/** The same with who and what it names set apart, each only where it is a word of its own, and the longer name first where one is in the other. */
export function named(text: string, all: Named[]): Story['words'] {
  const words: Story['words'] = [], names = all.filter(({ name }) => name).toSorted((a, b) => b.name.length - a.name.length);
  const letter = (at: number) => /[\p{L}\p{N}]/u.test(text[at] ?? '');
  let from = 0, at = 0;
  while (at < text.length) {
    const one = names.find(({ name }) => text.startsWith(name, at) && !letter(at - 1) && !letter(at + name.length));
    if (!one) { at += 1; continue; }
    if (at > from) words.push(text.slice(from, at));
    words.push(one);
    from = at += one.name.length;
  }
  if (from < text.length) words.push(text.slice(from));
  return words;
}

const HOUR = 3_600_000, DAY = 24 * HOUR;
/** How long someone was away. */
export function awayFor(from: string, to: string): string {
  const gone = Date.parse(to) - Date.parse(from), hours = Math.max(1, Math.round(gone / HOUR)), days = Math.max(1, Math.round(gone / DAY)), weeks = Math.round(days / 7);
  if (hours < 24) return hours === 1 ? 'You were away an hour.' : `You were away ${hours} hours.`;
  if (days < 7) return days === 1 ? 'You were away a day.' : `You were away ${days} days.`;
  if (days < 60) return weeks === 1 ? 'You were away a week.' : `You were away ${weeks} weeks.`;
  return 'You were away a while.';
}
/** By the clock where they are. by hand: the hours people say it from */
export const helloAt = (hour: number) => (hour < 5 || hour >= 17 ? 'Evening' : hour < 12 ? 'Morning' : 'Afternoon');

/** The faces of a note are people, except where it shows covers. */
const isPeople = ({ told }: One) => !told.holds && told.kin !== 'ready' && told.kin !== 'here';
const people = (faces: Face[] | undefined, leads: Leads): Named[] => (faces ?? []).map(({ name, art }) => ({ name, art, someone: true, open: leads.someone(name) }));
const thing = ({ told, moment }: One): Named[] => (told.about ? [{ name: told.about, art: told.words.art ?? undefined, open: moment.note.open }] : []);

function story(of: One[], leads: Leads): Story {
  const one = of[0]!, { told, moment: { note }, answered } = one;
  if (of.length > 1) {
    const { title, line } = headOf(told.kin!, of), all = isPeople(one) ? of.flatMap(({ told }) => people(told.words.faces, leads)) : [];
    return { id: of.at(-1)!.id, words: named(both(title, line), [...all, ...of.flatMap(thing)]) };
  }
  const faces = isPeople(one) ? people(told.words.faces, leads) : (told.words.faces ?? []).map(({ name, art }) => ({ name, art, open: told.holds?.find(({ words }) => words.title === name) && note.open }));
  const said = named(answered ? both(note.title, note.line) : tells(note.title, note.line, told.about), [...faces, ...thing(one)]);
  return { id: one.id, words: said, actions: note.actions };
}

/** All of it between `from` and `to`, and what still waits for an answer first, however old. What came once they were back is no news from while they were away. Several of a kind are one sentence. More than `most` are left out, and `rest` is how many. */
export function storiesOf(all: readonly One[], from: number, to: number, most: number, leads: Leads): { stories: Story[]; rest: number } {
  const came = all.filter(({ told, moment }) => !told.passing && moment.at <= to && (moment.waits || moment.at > from)), waits = came.filter(({ moment }) => moment.waits), kins = new Map<string, One[]>();
  // What was answered here stays where it was read, so it is not among the others of its kind.
  for (const one of came) { if (one.moment.waits) continue; const kin = one.answered || one.told.caption ? undefined : kinOf(one.told), key = kin ?? one.id; kins.set(key, [...(kins.get(key) ?? []), one]); }
  const told = [...waits.map((one) => [one]), ...kins.values()], shown = told.slice(0, most);
  return { stories: shown.map((of) => story(of, leads)), rest: told.slice(most).flat().length };
}
