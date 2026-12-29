// What stands next to each other in Activity and is of one kind is one row, until someone opens it. The order stays by time.
import type { Face, Moment } from 'coastal';
import { many as count } from '../when';
import { kinOf, names, reacted, type Kin, type Told, type Words } from './kinds';

/** One thing that happened, as it stands in Activity. */
export type One = { id: string; told: Told; moment: Moment; /** It says what came of an answer. */ answered?: boolean; /** What is in it, for one notice about several. */ parts?: Moment[] };
/** What came while someone watched or was Busy, as the one row it is. */
export type Span = { id: string; title: string; ids: ReadonlySet<string> };
type Run = { kin?: Kin; span?: Span; of: One[] };

const day = (at: number) => new Date(at).toDateString();
const once = <T>(all: T[], key: (one: T) => string) => all.filter((one, at) => all.findIndex((other) => key(other) === key(one)) === at);
const faceOf = ({ told: { words, about } }: One): Face => (words.faces?.[0] ?? { name: about ?? words.title, art: words.art });
const peopleOf = (all: One[]) => once(all.flatMap(({ told }) => told.words.faces ?? []), ({ name }) => name);
const aboutOf = (all: One[]) => [...new Set(all.flatMap(({ told }) => told.about ?? []))];

/** The words for several of a kind, the newest first. */
export function headOf(kin: Kin, all: One[]): Words {
  const newest = all[0]!.told.words, people = peopleOf(all), about = aboutOf(all), who = names(people.map(({ name }) => name)), line = about.length ? names(about) : undefined;
  const covers = once(all, ({ told }) => told.about ?? told.words.title).map(faceOf), news = all.length;
  switch (kin) {
    case 'loved': return { faces: people, art: newest.art, title: reacted(people.map(({ name }) => name), all.map(({ told }) => told.felt?.sign ?? ''), `${all.length} things of yours`), line, news };
    case 'tips': return { faces: people, art: newest.art, title: about.length === 1 ? `${who} think you’d like this` : `${who} sent you ${count(about.length || all.length, 'title')}`, line, news };
    case 'friends': return { faces: people, art: newest.art, title: `${all.length} new friends`, line: who, news };
    case 'ready': return { faces: covers, art: newest.art, title: `${count(covers.length, 'title')} ${covers.length === 1 ? 'is' : 'are'} ready`, line, news };
    case 'here': return { faces: covers, art: newest.art, title: `${count(covers.length, 'title')} ${covers.length === 1 ? 'is' : 'are'} here`, line, news };
    case 'sync': return { icon: 'refresh', title: `${all.length} things from Trakt`, line: newest.title, news };
    case 'jobs': return { icon: 'warning', tone: 'danger', title: `${count(all.length, 'job')} failed`, line, news };
    // What it said last stands for all of it.
    case 'automation': return { ...newest, line: all.every(({ told }) => told.words.title === newest.title) ? `${all.length} times` : `And ${all.length - 1} more`, news };
  }
}
/** What came meanwhile, the newest first: its words, and how many more. */
export function meanwhile(title: string, all: One[]): Words {
  const newest = all[0]!.told.words, faces = once(all.map(faceOf).filter(({ art }, at) => art || all[at]!.told.words.faces), ({ name }) => name);
  return { faces: faces.length ? faces : undefined, art: newest.art, icon: newest.icon ?? 'layers', title, line: all.length > 1 ? `${newest.title}, and ${all.length - 1} more` : newest.title, news: all.length };
}

/** `all` is the newest first. `open` holds what was opened, by any of what is in it, and `flip` opens and closes. */
export function gather(all: One[], spans: Span[], open: ReadonlySet<string>, flip: (ids: string[], open: boolean) => void): Moment[] {
  const runs: Run[] = [];
  for (const one of all) {
    // It stands under now, so it is not between the others.
    if (one.moment.waits) continue;
    const { told, moment } = one, last = runs.at(-1);
    const span = told.caption ? undefined : spans.find(({ ids }) => ids.has(one.id)), kin = told.caption || span ? undefined : told.kin;
    if (last && (span ? last.span === span : kin && kinOf(last.of[0]!.told) === kinOf(told) && day(last.of[0]!.moment.at) === day(moment.at))) last.of.push(one);
    else runs.push({ kin, span, of: [one] });
  }
  return [...all.filter(({ moment }) => moment.waits).map(({ moment }) => moment), ...runs.flatMap(({ kin, span, of }): Moment[] => {
    const newest = of[0]!, oldest = of.at(-1)!;
    if (of.length === 1) return newest.parts?.length ? inside(newest, open.has(newest.id), flip) : [newest.moment];
    const ids = of.map(({ id }) => id), shown = ids.some((id) => open.has(id)), words = span ? meanwhile(span.title, of) : headOf(kin!, of);
    // Closed it keeps the name of the first of them, so the row that was there becomes it.
    if (!shown) return [{ at: newest.moment.at, note: { ...words, id: oldest.id, open: () => flip(ids, true) } }];
    // Open, it stands before the first of them, so the order by time stays.
    return [{ at: oldest.moment.at, note: { id: `${oldest.id} all`, icon: 'layers', title: words.title, sign: 'down', open: () => flip(ids, false) } }, ...of.map(({ moment }) => moment)];
  })];
}
/** One notice about several, which opens the same way.  */
function inside({ id, moment, parts = [] }: One, open: boolean, flip: (ids: string[], open: boolean) => void): Moment[] {
  if (!open) return [{ ...moment, note: { ...moment.note, open: () => flip([id], true) } }];
  return [{ at: moment.at, note: { id: `${id} all`, icon: 'layers', title: 'New this week', sign: 'down', open: () => flip([id], false) } }, ...parts];
}
