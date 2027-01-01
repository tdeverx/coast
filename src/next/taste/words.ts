// How what someone says about their taste is written. No looks in here.
import type { SaidPart } from 'coastal';
import type { CollectionTaste } from '#lib/social/collection-taste.server.js';
import { mediumForTasteKind } from '#lib/social/taste-profile.js';
import { agrees, mediumWords, type MatchReason as Reason } from '#lib/social/taste-reasons.js';
import { saidWords, wordOf, type Ratings } from '#lib/social/taste-said.js';
import type { TasteAnswer, TasteChoice, TasteFor, TasteLine } from '#lib/social/taste-page.js';
import { pageTopic } from '#lib/topics.js';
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
export function sidesOf(reasons: readonly Reason[], few = FEW) {
  // What has no name of its own only speaks where nothing else does.
  const named = reasons.filter(({ minor }) => !minor), all = named.length ? named : reasons;
  return { good: all.filter(({ good }) => good).slice(0, few), bad: all.filter(({ good }) => !good).slice(0, few) };
}
/** by hand: as many on the side of the number as are read, and on the other. All of them are where it leads */
const TOLD = { with: 3, against: 2 };
type Part = string | Said;
type Said = Exclude<SaidPart, string>;
/** Beside each other, what is only said is one string. */
const joined = (parts: SaidPart[]) => parts.reduce<SaidPart[]>((all, part) => { const last = all.at(-1); if (typeof part === 'string' && typeof last === 'string') all[all.length - 1] = last + part; else all.push(part); return all; }, []);
const capital = ([first, ...rest]: Part[]): Part[] => (typeof first === 'string' ? [first.charAt(0).toUpperCase() + first.slice(1), ...rest] : first ? [{ ...first, text: first.text.charAt(0).toUpperCase() + first.text.slice(1) }, ...rest] : []);
/** Whoever made it is behind it, everything else is in it. */
const inside = ({ made, trait }: Reason) => (made || (trait && /^(studio|by):/.test(trait)) ? 'behind' : 'in');
/** The kinds of cards by what taste goes by. */
const screen: Record<string, string> = { film: 'movie', series: 'show', volume: 'comic' };
const does = (medium: string) => mediumWords[medium] ?? { did: 'played', one: 'title' };
/** Their stars in words. `whole`: with what they give as a rule and which one they liked most, for the one that is said first. */
function starred({ many: all, stars, usual, best, worst }: Ratings, one: string, good: boolean, whole: boolean) {
  const edge = good ? best : worst, far = Math.abs(stars - usual) >= 0.25 && (stars > usual) === good; // by hand: closer than that is no difference
  return `${starsOf(stars)} on average over ${many(all, one)}${whole && far ? `, ${good ? 'above' : 'below'} your usual ${starsOf(usual)}` : ''}${whole && edge.stars !== stars ? `. ${edge.title} is your ${good ? 'highest' : 'lowest'} with ${starsOf(edge.stars)}` : ''}`;
}
/** What they said of it themselves, unless it now stands on the other side. */
const saidOf = ({ how, told, good, but }: Reason) => how ?? (told && (but || told > 0 === good) ? told : undefined);
/** Someone is not a thing. */
const them = (trait?: string) => (trait && /^(person|by):/.test(trait) ? 'them' : 'it');
/** One reason as a sentence of its own, without its capital and its full stop: what they said or did, never only that it counts. */
function sentence(one: Reason, to: (one: Pick<Reason, 'trait' | 'name'>) => SaidPart, medium: string, whole: boolean): Part[] {
  const { did, one: thing } = does(medium), { good, ratings, seen, but } = one, how = saidOf(one), name = to(one), fits = agrees(one), it = them(one.trait);
  if (how) return [
    `you ${saidWords[how]} `, name,
    ...(ratings && fits && !but ? [ratings.many === 1 ? ` and gave ${ratings.best.title} ${stars(ratings.stars)}` : ` and rate ${it} ${starred(ratings, thing, good, whole)}`] : []),
    ...(but ? [', but ', to(but), ' is an exception for you'] : []),
  ];
  if (one.as === 'pair') { const [a, b] = one.name.split(' + '); return a && b ? [plain(a), ' and ', plain(b), good ? ' together usually work for you' : ' together rarely work for you'] : [name, good ? ' works for you' : ' rarely works for you']; }
  if (one.as === 'habit') return [good ? `it is close to what you usually choose` : `it is not what you usually choose`];
  if (one.as === 'likeness') return [good ? `the ${thing}s most like it did well with you` : `the ${thing}s most like it did not do well with you`];
  if (one.as === 'crowd') return [good ? `people who rate ${thing}s like you do tend to enjoy it` : `people who rate ${thing}s like you do tend to enjoy it less`];
  if (one.minor) return [good ? `the smaller things in it are ones you tend to like` : `the smaller things in it are ones you tend not to like`];
  if (ratings && fits) return ratings.many === 1 ? [name, ` is also ${inside(one)} ${ratings.best.title}, which you gave ${stars(ratings.stars)}`] : ['you rate ', name, ` ${starred(ratings, thing, good, whole)}`];
  if (one.like) return [name, ` is also ${inside(one)} ${one.like}, which you rated ${good ? 'high' : 'low'}`];
  if (seen && good && seen.many > 1) return [name, ` is ${inside(one)} ${many(seen.many, thing)} you ${did}`, seen.again > 1 ? `, ${seen.again} of them more than once` : seen.done > 1 && seen.done < seen.many ? `, ${seen.done} of them to the end` : ''];
  if (seen && !good && seen.left) return [`you dropped ${seen.left === 1 ? 'one' : seen.left} of the ${many(Math.max(seen.many, seen.left), thing)} with `, name];
  return [name, good ? ' usually works for you' : ' usually works less well for you'];
}
/** What they only said, with nothing they did to show for it, is one sentence: a list of things they love, then of what they like. */
const bare = (one: Reason) => !!saidOf(one) && !one.but && !(one.ratings && agrees(one));
function onlySaid(all: Reason[], to: (one: Pick<Reason, 'trait' | 'name'>) => SaidPart): Part[] {
  const strongest = [...all].sort((a, b) => Math.abs(saidOf(b)!) - Math.abs(saidOf(a)!)), hows = [...new Set(strongest.map((one) => saidOf(one)!))];
  return hows.flatMap((how, i) => { const names = all.filter((one) => saidOf(one) === how); return [i ? ' and ' : 'you ', `${saidWords[how]} `, ...names.flatMap((one, at) => [...(at ? [at === names.length - 1 ? ' and ' : ', '] : []), to(one)])]; });
}
/** Each reason as a sentence, and those that were only said as one of them, where the first of them stands. */
function sentences(all: Reason[], to: (one: Pick<Reason, 'trait' | 'name'>) => SaidPart, medium: string, whole: boolean): Part[][] {
  const only = all.filter(bare), also = all.filter((one, i) => i && starry(one));
  return all.flatMap((one, i) => {
    if (bare(one) && only.length > 1) return one === only[0] ? [onlySaid(only, to)] : [];
    if (!also.includes(one) || !starry(all[0]!)) return [sentence(one, to, medium, whole && !i)];
    // After the first with all there is to say, the others only need their number.
    return one === also[0] ? [['you also rate ', ...also.flatMap((other, at) => [...(at ? [at === also.length - 1 ? ' and ' : ', '] : []), to(other), ` ${starsOf(other.ratings!.stars)}`])]] : [];
  });
}
const starry = (one: Reason) => !saidOf(one) && !!one.ratings && one.ratings.many > 1 && agrees(one);
/** The ones worth reading, the strongest first. What they said themselves is always among them, and what only compares or adds up comes after what has a name. */
function worth(side: Reason[], most: number) {
  // A decade or an age rating is not why anyone watches something.
  const rank = ({ trait, as }: Reason) => (trait || as === 'pair' ? 0 : as ? 1 : 2), best = Math.min(...side.map(rank)), named = side.filter((one) => rank(one) < 2 || best === 2).sort((one, other) => rank(one) - rank(other));
  const first = named.slice(0, most), own = named.find((one) => saidOf(one));
  return !own || first.some((one) => saidOf(one)) ? first : [...first.slice(0, -1), own];
}
const stars = (much: number) => `${starsOf(much)} ${much === 1 ? 'star' : 'stars'}`;
/** Half of two things that count together. A topic is written small, a name as it is. */
const plain = (name: string) => { const topic = pageTopic(name); return topic ? wordOf(topic.trait, topic.name) : name; };
/** Why it fits someone or does not, as sentences: first what brings the number where it is, then what goes against that. `leads`: where a name goes. */
export function whySays(score: number, reasons: readonly Reason[], leads: (reason: Pick<Reason, 'trait' | 'name'>, text: string) => SaidPart = (_, text) => ({ text }), kind = 'movie'): SaidPart[] {
  const to = (reason: Pick<Reason, 'trait' | 'name'>) => leads(reason, reason.trait ? wordOf(reason.trait, reason.name) : reason.name);
  // What moves the number by less than one is not why it is what it is. An exception is worth saying even when it leaves nothing of what they said.
  const heard = reasons.filter(({ points, but }) => points === undefined || Math.abs(points) >= 0.5 || but), but = reasons.find((one) => one.but && saidOf(one)), sides = sidesOf((heard.length ? heard : reasons.filter(({ points }) => points !== 0)).filter((one) => one !== but), Infinity);
  const medium = mediumForTasteKind(screen[kind] ?? kind) ?? 'movie', fits = score >= 50, [first, second] = fits ? [sides.good, sides.bad] : [sides.bad, sides.good];
  const ahead = sentences(worth(first, TOLD.with), to, medium, true), against = sentences(worth(second, TOLD.against), to, medium, false);
  return joined([...ahead, ...against.map((one, i) => (i || !ahead.length ? one : [fits ? 'against it, ' : 'still, ', ...one])), ...(but ? [sentence(but, to, medium, false)] : [])].flatMap((one, i) => [...(i ? [' '] : []), ...capital(one), '.']));
}
/** What someone thinks of what a whole page is about: a studio, a network, a genre, a theme or a person. */
export function tasteSays({ trait, name }: Pick<TasteChoice, 'trait' | 'name'>, { how, ratings }: TasteFor): SaidPart[] {
  const it = { text: wordOf(trait, name) }, average = ratings && ratings.many > 1 && starred(ratings, 'title', ratings.stars >= ratings.usual, true), one = ratings && !average && `gave ${ratings.best.title} ${stars(ratings.stars)}`;
  if (how) return [`You ${saidWords[how]} `, it, average ? ` and rate ${them(trait)} ${average}.` : one ? ` and ${one}.` : '.'];
  return average ? ['You rate ', it, ` ${average}.`] : one ? [`You ${one}.`] : [];
}
/** What the number of a collection is made of: its titles, and the ones that fit most and least. */
export function collectionSays({ members, breakdown }: CollectionTaste): SaidPart[] {
  const known = (breakdown?.titles ?? []).flatMap(({ title, score }) => (score === null ? [] : [{ title, score }])).sort((a, b) => b.score - a.score), best = known[0], least = known.at(-1);
  if (!best || !least) return [];
  return joined([`${members.matched} of its ${many(members.total, 'title')} count. `, { text: best.title }, ` fits you best with ${best.score}%`, ...(least.score < best.score ? [', ', { text: least.title }, ` least with ${least.score}%`] : []), '.',
    ...(breakdown!.watched ? [` You watched ${breakdown!.watched === members.total ? 'all of them' : `${breakdown!.watched} of them`}.`] : [])]);
}
/** by hand: a few of each to begin with, as all of them stand further down */
const EACH = 3;
/** One of the groups by its place in an address, like `studios`. */
export const groupOf = ({ groups }: Pick<TasteAnswer, 'groups'>, id: string) => groups.find(({ name }) => name.toLowerCase() === id);
/** What someone hasn't said anything about yet, a few of each group. */
export const openOf = ({ groups }: TasteAnswer, said: (trait: TasteChoice['trait']) => unknown) => groups.flatMap(({ all }) => all.filter(({ trait }) => !said(trait)).slice(0, EACH)).slice(0, 2 * EACH);
