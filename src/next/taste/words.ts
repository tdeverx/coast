// How what someone says about their taste is written. No looks in here.
import type { SaidPart } from 'coastal';
import type { MatchReason as Reason } from '#lib/social/taste-reasons.js';
import { saidWords, wordOf } from '#lib/social/taste-said.js';
import type { TasteAnswer, TasteChoice, TasteLine } from '#lib/social/taste-page.js';
import { picturesOf } from '../pictures';
import { many } from '../when';

/** The picture that stands for what someone has a taste for. It says nothing about the title it is from, so it is in colour whether that one is there or not. */
export const faceOf = ({ face }: Pick<TasteChoice, 'face'>) => (face ? picturesOf({ ...face, available: true, canOpen: true }, false) : []);
export const starsOf = (stars: number) => stars.toFixed(1).replace('.0', '');
export const exceptSays = (except: TasteLine['except']) => except && `Except ${except.word}${except.many && except.stars !== undefined ? `, ${except.many} rated ${starsOf(except.stars)}` : ''}`;
export const doubtSays = ({ how, word, many: count, stars }: TasteAnswer['doubts'][number]) => ({ label: `You ${how > 0 ? 'like' : 'dislike'} ${word}`, line: `But you gave ${count} of them ${starsOf(stars)} stars on average` });
export const goneSays = (gone: number) => (gone ? `${many(gone, 'other suggestion')} ${gone === 1 ? 'goes' : 'go'} too` : 'Others move down, none go');
/** by hand: as many reasons on either side as someone reads */
const FEW = 4;
export const sidesOf = (reasons: readonly Reason[]) => ({ good: reasons.filter(({ good }) => good).slice(0, FEW), bad: reasons.filter(({ good }) => !good).slice(0, FEW) });
/** by hand: as many of each as one sentence holds, all of them are where it leads */
const TOLD = 2;
const listed = (all: SaidPart[]) => all.flatMap((one, i): SaidPart[] => (i ? [i === all.length - 1 ? ' and ' : ', ', one] : [one]));
/** What someone said themselves, and what they gave titles that have the same. */
function clauses(reasons: readonly Reason[], leads: (reason: Reason) => SaidPart): SaidPart[][] {
  const own = reasons.filter(({ like }) => !like).slice(0, TOLD), learned = reasons.filter(({ like }) => like).slice(0, TOLD);
  // The same word once: "you love A and B, and like C".
  const words = [...Map.groupBy(own, ({ how, good }) => (how ? saidWords[how] : good ? 'rate high' : 'rate low'))].map(([word, all]): SaidPart[] => { const [verb, much] = word.split(' '); return [`${verb} `, ...listed(all.map(leads)), ...(much ? [` ${much}`] : [])]; });
  const shared = [...Map.groupBy(learned, ({ like }) => like!)].map(([like, all]): SaidPart[] => [...listed(all.map(leads)), ' with ', { text: like }]);
  return [
    ...(words.length ? [['you ', ...words.flatMap((one, i) => (i ? [', and ', ...one] : one))]] : []),
    ...(shared.length ? [['it shares ', ...shared.flatMap((one, i) => (i ? [' and ', ...one] : one)), `, which you rated ${learned[0]!.good ? 'high' : 'low'}`]] : []),
  ];
}
/** Beside each other, what is only said is one string. */
const joined = (parts: SaidPart[]) => parts.reduce<SaidPart[]>((all, part) => { const last = all.at(-1); if (typeof part === 'string' && typeof last === 'string') all[all.length - 1] = last + part; else all.push(part); return all; }, []);
/** Why it fits someone or does not, as sentences: first what brings the number where it is, then what goes against that. `leads`: where a name goes. */
export function whySays(score: number, reasons: readonly Reason[], leads: (reason: Reason, text: string) => SaidPart = (_, text) => ({ text })): SaidPart[] {
  const to = (reason: Reason) => leads(reason, reason.trait ? wordOf(reason.trait, reason.name) : reason.name);
  const fits = score >= 50, { good, bad } = sidesOf(reasons.filter(reason => reason.points !== 0));
  if (reasons.some(reason => reason.points !== undefined)) {
    const sentence = (one: Reason | undefined): SaidPart[] => {
      if (!one) return [];
      if (one.source === 'said' && one.how) return ['You ', saidWords[one.how], ' ', to(one), '.'];
      return [one.good ? 'Your match goes up for ' : 'Your match goes down for ', to(one), '.'];
    };
    const [first, second] = fits ? [good[0], bad[0]] : [bad[0], good[0]];
    return joined([...sentence(first), ...(first && second ? [' '] : []), ...sentence(second)]);
  }
  const [first, second] = clauses(fits ? good : bad, to), other = clauses(fits ? bad : good, to);
  const capital = (parts: SaidPart[]) => parts.map((part, i) => (!i && typeof part === 'string' ? part.charAt(0).toUpperCase() + part.slice(1) : part));
  return joined([
    ...(first ? [fits ? 'A match because ' : 'Not much of a match, because ', ...first, '.'] : []),
    ...(second ? [' ', ...capital(second), '.'] : []),
    ...(other.length ? [first ? (fits ? ' Against it, ' : ' Still, ') : (fits ? 'Against it, ' : 'It still has something: '), ...other.flatMap((one, i) => (i ? [', and ', ...one] : one)), '.'] : []),
  ]);
}
/** by hand: a few of each to begin with, as all of them stand further down */
const EACH = 3;
/** One of the groups by its place in an address, like `studios`. */
export const groupOf = ({ groups }: Pick<TasteAnswer, 'groups'>, id: string) => groups.find(({ name }) => name.toLowerCase() === id);
/** What someone hasn't said anything about yet, a few of each group. */
export const openOf = ({ groups }: TasteAnswer, said: (trait: TasteChoice['trait']) => unknown) => groups.flatMap(({ all }) => all.filter(({ trait }) => !said(trait)).slice(0, EACH)).slice(0, 2 * EACH);
