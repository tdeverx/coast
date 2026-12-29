// How what someone says about their taste is written. No looks in here.
import type { Reason } from '#lib/social/taste-said.js';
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
/** by hand: a few of each to begin with, as all of them stand further down */
const EACH = 3;
/** One of the groups by its place in an address, like `studios`. */
export const groupOf = ({ groups }: Pick<TasteAnswer, 'groups'>, id: string) => groups.find(({ name }) => name.toLowerCase() === id);
/** What someone hasn't said anything about yet, a few of each group. */
export const openOf = ({ groups }: TasteAnswer, said: (trait: TasteChoice['trait']) => unknown) => groups.flatMap(({ all }) => all.filter(({ trait }) => !said(trait)).slice(0, EACH)).slice(0, 2 * EACH);
